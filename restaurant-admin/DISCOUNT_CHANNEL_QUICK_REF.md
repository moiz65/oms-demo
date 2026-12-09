# Quick Reference: Discount Channel Feature

## What Changed?
Discounts now have a **Channel** field that separates POS and Website discounts.

## Channel Options
| Option | Value | Used For |
|--------|-------|----------|
| All Channels | `all` | Applies to both POS and Website |
| POS Only | `pos` | Walk-in and counter sales only |
| Website Only | `website` | Online orders only |

## Where to Find It
**Admin Panel**: Marketing → Discounts

## UI Location in Form
```
Discount Form:
├── Branch Scope
├── Name
├── Type & Value
├── Channel ← NEW FIELD (Dropdown)
├── Categories
└── Schedule
```

## Table Display
Discounts table now shows Channel column with values:
- "All Channels"
- "POS"
- "Website"

## Default Behavior
- **New discounts**: Default to "All Channels" (safe default)
- **Existing discounts**: Automatically set to "All Channels"
- **API requests**: Channel is optional, defaults to "all"

## Database
- **Column**: `discounts.channel`
- **Type**: VARCHAR(20)
- **Values**: 'all', 'pos', 'website'
- **Default**: 'all'

## API Usage

### Create
```json
POST /api/discounts
{
  "name": "...",
  "channel": "pos" // or "website" or "all"
}
```

### Update
```json
PUT /api/discounts/:id
{
  "channel": "website"
}
```

### Response
```json
{
  "id": "disc123",
  "name": "...",
  "channel": "pos",
  ...
}
```

## Deployment Checklist
- [ ] Run: `npm run db:migrate`
- [ ] Verify: `SELECT channel FROM discounts LIMIT 1;` returns data
- [ ] Restart backend
- [ ] Clear browser cache
- [ ] Test: Create discount with new Channel field

## Common Tasks

### Create POS-Only Discount
1. Marketing > Discounts
2. Add Discount
3. Fill in Name, Type, Value
4. Set Channel: "POS Only"
5. Save

### Create Website-Only Discount
1. Marketing > Discounts
2. Add Discount
3. Fill in Name, Type, Value
4. Set Channel: "Website Only"
5. Save

### Edit Channel of Existing Discount
1. Marketing > Discounts
2. Click pencil icon on discount
3. Change Channel dropdown
4. Save

## Technical Details

### Files Modified
- `src/database/migrations/039_discount_channel.sql`
- `src/models/catalog.model.js`
- `src/services/catalog.service.js`
- `src/features/marketing/DiscountsPage.jsx`

### No Changes Needed For
- Coupon or Offer functionality
- Product discount fields
- Pricing calculations (yet - ready for future implementation)
- Existing discount data

## Need Help?
See detailed guides:
- `DISCOUNT_CHANNEL_TESTING.md` - Testing procedures
- `DISCOUNT_CHANNEL_COMPLETE.md` - Full documentation
