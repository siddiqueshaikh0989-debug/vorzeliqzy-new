import re

with open('src/components/editor/feature-registry.tsx', 'r') as f:
    content = f.read()

# 1. Add tierOrder before the return line
tier_order = '  const tierOrder = { free: 0, premium: 1, premium_plus: 2 };\n\n'
content = content.replace(
    '  return tierOrder[panel.entitlement] > tierOrder[userTier];',
    tier_order + '  return tierOrder[panel.entitlement] > tierOrder[userTier];'
)

# 2. Add the 125 entries BEFORE the anime-studio entry
# Read the entries from a file
with open('/tmp/entries_block.txt', 'r') as f:
    entries_block = f.read()

# Find the position before anime-studio
anime_pos = content.find('"anime-studio":')
if anime_pos != -1:
    # Insert entries before anime-studio
    content = content[:anime_pos] + entries_block + content[anime_pos:]
    
    with open('src/components/editor/feature-registry.tsx', 'w') as f:
        f.write(content)
    
    print('Added 125 entries and fixed tierOrder')
    print('Entitlement count:', content.count('entitlement:'))
else:
    print('Could not find anime-studio entry')
