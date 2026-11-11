import re

with open('src/components/editor/feature-registry.tsx', 'r') as f:
    content = f.read()

# Fix the tierOrder first
tier_order_pos = content.find('tierOrder = { free: 0, premium: 1, premium_plus: 2 ')
if tier_order_pos != -1:
    end_brace_pos = content.find('};', tier_order_pos)
    semicolon_pos = content.find(';', end_brace_pos + 2)
    if semicolon_pos != -1:
        content = content[:tier_order_pos] + 'tierOrder = { free: 0, premium: 1, premium_plus: 2 };' + content[semicolon_pos + 1:]

# Now reconstruct the file with proper placement of batch4 entries
# Find the anime-studio entry and the public API section
anime_pos = content.find('"anime-studio"')
if anime_pos != -1:
    anime_brace_pos = content.find('};', anime_pos)
    
    # Find where the entries start
    entries_start = content.find('"f626-room-acoustics"', anime_brace_pos)
    if entries_start != -1:
        # Find the end of entries
        f750_pos = content.find('f750-vz-editing-master-control-engine', entries_start)
        if f750_pos != -1:
            f750_brace_pos = content.find('};', f750_pos)
            
            # Rebuild:
            # 1. Keep everything up to (but not including) the entries_start
            #    This includes the fixed tierOrder and the anime-studio entry + '};'
            # 2. Add the entries we inserted
            # 3. Add the closing '};' for PANEL_REGISTRY
            # 4. Add everything after (Public API exports)
            
            # The entries_start points to the first entry, which is after the anime-studio '};'
            # So we keep content[:entries_start] which includes tierOrder and anime-studio
            before_entries = content[:entries_start]
            rest_after_entries = content[f750_brace_pos + 2:]  # skip f750 entry and its };
            
            # The entries themselves
            entries_part = content[entries_start:f750_brace_pos]
            
            # Rebuild
            new_content = before_entries + entries_part + '};\n' + rest_after_entries
            
            with open('src/components/editor/feature-registry.tsx', 'w') as f:
                f.write(new_content)
            
            print('Regenerated registry with 125 batch4 entries')
            print('Entitlement count: ' + str(new_content.count('entitlement:')))
else:
    print('Could not find anime-studio entry')
