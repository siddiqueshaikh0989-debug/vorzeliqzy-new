import re

with open('src/components/editor/feature-registry.tsx', 'r') as f:
    lines = f.readlines()

# Find key positions in the file
# Find the anime-studio entry
anime_studio_idx = None
entries_start_idx = None
entries_end_idx = None
tier_order_idx = None
return_idx = None

for i, line in enumerate(lines):
    if '"anime-studio"' in line:
        anime_studio_idx = i
    if 'f626-room-acoustics' in line:
        if entries_start_idx is None:
            entries_start_idx = i
    if 'f750-vz-editing' in line:
        entries_end_idx = i
    if 'tierOrder = { free: 0, premium: 1' in line:
        tier_order_idx = i
    if 'return tierOrder[panel.entitlement]' in line:
        return_idx = i

print('anime_studio_idx:', anime_studio_idx)
print('entries_start_idx:', entries_start_idx)
print('entries_end_idx:', entries_end_idx)
print('tier_order_idx:', tier_order_idx)
print('return_idx:', return_idx)

# The proper structure should be:
# ... entries before anime-studio ...
#   \"anime-studio\": {...},       <- anime_studio_idx
# };                              <- entries_end_idx + 1
# [blank line]
# [starts the isPanelLocked function]
#   const panel = ...;
#   if (!panel) return false;
#   const tierOrder = {...};
#   return tierOrder[...];
# }

# Current broken structure:
# ... entries before anime-studio ...
#   \"anime-studio\": {...},       <- anime_studio_idx
# 
#   const tierOrder = { free: 0, premium: 1, premium_plus: 2  <- BROKEN
#   \"f626-room-acoustics\": ...,   
#   ... 125 entries ...
#   \"f750-...\": ..., },
#
#   return tierOrder[...];        <- return_idx
# }

# The entries are entries_start_idx to entries_end_idx
# The anime-studio entry is at anime_studio_idx
# The tier_order is at tier_order_idx (but we need to reconstruct it)
# The return is at return_idx

# Steps:
# 1. Everything up to anime_studio_idx (the normal entries)
# 2. The anime-studio entry is actually the LAST entry, so it should be at the end
#    Actually, the current structure has:
#    ... normal entries ... [after entries_end + 1]
#    \"anime-studio\": {...},     <- this is a PANEL_REGISTRY entry
#    [blank]
#    const tierOrder = {...}     <- BROKEN
#    [entries_block - 125 entries]
#    
#    return tierOrder...;
# }

# We need to:
# 1. Extract the 125 batch4 entries (from entries_start_idx to entries_end_idx)
# 2. Remove the anime-studio entry from line anime_studio_idx (it's still a PANEL_REGISTRY entry)
# 3. Remove the tier_order line (it's broken, will be reconstructed)
# 4. Remove the return line and closing brace (they're the function body)
# 5. Insert: [entries_block] + '};\n\n' before the function

# The function starts at: find 'export function isPanelLocked' before return_idx
# The function ends at: return_idx + 1 (the '}')

func_start = None
for i in range(return_idx - 1, 0, -1):
    if 'export function isPanelLocked' in lines[i]:
        func_start = i
        break
print('func_start:', func_start)

# The function body is:
# ... isPanelLocked function ...
#   const panel = ...;
#   if (!panel) return false;
#   [tier_order] - broken
#   [entries_block] - 125 entries (WRONG PLACE)
#   return tierOrder[...];
# }

# The function should be:
# ... isPanelLocked function ...
#   const panel = ...;
#   if (!panel) return false;
#   const tierOrder = {...};
#   return tierOrder[...];
# }

# So we need to:
# 1. Take the function up to (but not including) tier_order_idx (which is the broken tierOrder)
#    This includes: ['export function isPanelLocked...', '  const panel = ...', '  if (!panel) return false;', '\n']
# 2. Add the fixed tierOrder line
# 3. Add everything after the function body (the '}' that closes the function)

# But the entries are between tier_order_idx and return_idx
# So we need to split the function at the correct points

# The function structure in the file is:
# [func_start] export function isPanelLocked(...) {
#     const panel = ...;
#     if (!panel) return false;
#     const tierOrder = { free: 0, premium: 1, premium_plus: 2 
#     "f626-room-acoustics": ...,          <- entry (wrong place)
#     ...
#     "f750-...": ..., },
#     return tierOrder[panel.entitlement] > tierOrder[userTier];
# }

# We need to:
# Function part 1: [func_start] to [tier_order_idx - 1]
# Fixed tier_order: '  const tierOrder = { free: 0, premium: 1, premium_plus: 2 };\n'
# Function part 2: from [return_idx] to the closing '}'

# And the entries_block should be in the registry part

# Extract the 125 entries
entries = []
for i in range(entries_start_idx, entries_end_idx + 1):
    entries.append(lines[i])
entries_str = ''.join(entries)

# The entries_block is between tier_order_idx and return_idx (inclusive of tier_order, 
# but tier_order is broken, so the entries are between tier_order and return)
# Actually, the entries are from entries_start_idx to entries_end_idx

# Find the function end (the '}' closing the function)
func_end = None
brace_count = 0
in_function = False
for i in range(return_idx, len(lines)):
    line = lines[i]
    if 'export function isPanelLocked' in lines[i]:
        in_function = True
    if in_function:
        brace_count += line.count('{') - line.count('}')
        if brace_count == 0 and i > func_start:
            func_end = i
            break
print('func_end:', func_end)

# The isPanelLocked function body (lines)
# from func_start to func_end (inclusive)
is_panel_locked_body = ''.join(lines[func_start:func_end + 1])
print('is_panel_locked_body:')
print(is_panel_locked_body[:500])
print('...')
print(is_panel_locked_body[-200:])

# We need to extract the function, removing the entries and fixing the tier_order
# The function with entries should become:
# export function isPanelLocked(...) {
#   const panel = ...;
#   if (!panel) return false;
#   const tierOrder = { free: 0, premium: 1, premium_plus: 2 };
#   return tierOrder[panel.entitlement] > tierOrder[userTier];
# }

# Find where the fixed function should be
# The function part before entries (before tier_order_idx)
func_before_entries = ''.join(lines[func_start:tier_order_idx])

# The function after entries (after entries_end_idx, includes return and closing brace)
# Find the 'return' line and the closing '}'
# The return is at return_idx
# After return_idx, we have '}\n' that closes the function

# The fixed function body:
# [func_before_entries]  (includes 'export function isPanelLocked...' and 'const panel...' and 'if (!panel) return false;')
# '  const tierOrder = { free: 0, premium: 1, premium_plus: 2 };\n'
# [everything from return_idx onwards (which includes 'return' and '}')]

# Wait, but entries_end_idx is the last entry (f750), and after that there's '};\n' which closes PANEL_REGISTRY
# But the entries are inside the function, so the '};' is also inside the function
# So we need to be careful

# Let me re-check the structure
print('\n=== Structure around entries and function ===')
for i in range(tier_order_idx - 5, return_idx + 5):
    print(f'{i+1}: {lines[i].rstrip()}')

# The entries are at entries_start_idx to entries_end_idx
# After entries_end_idx, there's '};' which closes PANEL_REGISTRY
# Then blank line, then 'return tierOrder...'

# So what we have is:
# ... [entries before anime-studio]
#   \"anime-studio\": {...},   <- anime_studio_idx
# 
#   const tierOrder = {         <- tier_order_idx (broken)
#   \"f626-room-acoustics\": ...,  <- entries_start_idx
#   ...
#   \"f750-...\": ..., },
#   };                            <- entries_end_idx + 1 (closes PANEL_REGISTRY)
# 
#   return tierOrder[...];        <- return_idx
# }                                  <- closes the function

# So entries_end_idx + 1 is the '};' that closes PANEL_REGISTRY
# And then return_idx and the closing '}' are the function

# We need to:
# 1. Extract the 125 entries from entries_start_idx to entries_end_idx
# 2. Remove them from the function
# 3. Fix the tierOrder
# 4. Reconstruct the function

# The file structure is:
# [registry entries - normal]  ...  [entries before anime-studio]
#   [anime-studio entry]        <- anime_studio_idx
# [blank line]
# [broken tierOrder]            <- tier_order_idx
# [125 entries]                 <- entries_start_idx to entries_end_idx
# [blank line]
# [return and closing brace]    <- return_idx to func_end

# The correct structure should be:
# [registry entries - normal]
#   [anime-studio entry]        <- anime_studio_idx
# [blank line]
# [125 entries]                 <- entries_start_idx to entries_end_idx
# };
# 
# [function - isPanelLocked]
#   const panel = ...;
#   if (!panel) return false;
#   const tierOrder = {...};
#   return tierOrder[...];
# }

# So the steps:
# 1. Keep everything up to anime_studio_idx (the normal entries before anime-studio)
# 2. Add the anime-studio entry (with comma)
# 3. Add the 125 entries
# 4. Add '};' closing PANEL_REGISTRY
# 5. Add the isPanelLocked function

# Find the anime-studio entry content (with comma)
anime_entry = lines[anime_studio_idx]
if not anime_entry.rstrip().endswith(','):
    anime_entry = anime_entry.rstrip() + ',\n'
else:
    anime_entry = anime_entry

# Everything up to anime_studio_idx
before_anime = ''.join(lines[:anime_studio_idx])

# The 125 entries
entries_str = ''.join(lines[entries_start_idx:entries_end_idx + 1])

# Close the registry
close_registry = '};\n\n'

# Find the isPanelLocked function from func_start to the end
# It should include the fixed tierOrder and the return
# We need to reconstruct the function body

# The broken function body (lines from func_start to func_end)
function_lines = lines[func_start:func_end + 1]
print('Function body lines:')
print(function_lines[:10])

# The function should be:
# export function isPanelLocked(...) {
#   const panel = ...;
#   if (!panel) return false;
#   const tierOrder = {...};
#   return tierOrder[...];
# }

# We need to:
# 1. Keep the function signature and the first 2 lines
# 2. Replace the broken tierOrder with the fixed one
# 3. Keep the rest

# Actually, let me look at the function body more carefully
# Print the function body lines
for i, line in enumerate(lines[func_start:func_end + 1]):
    print(f'  {i}: {line.rstrip()}')
END
