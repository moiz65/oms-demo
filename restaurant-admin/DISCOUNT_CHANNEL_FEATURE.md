# Discount Channel Feature Implementation

## Overview
Added support for separate discount management by sales channel (POS vs Website). Discounts can now be configured to apply to:
- **All Channels** (default for backward compatibility)
- **POS Only** (point-of-sale/walk-in)
- **Website Only** (online orders)

## Changes Made

### Database
**Migration File**: `039_discount_channel.sql`
- Added `channel` VARCHAR(20) column to `discounts` table
- Added index on channel column for query optimization
- Default value is 'all' for backward compatibility
- Valid values: 'pos', 'website', 'all'

### Backend

#### Model Changes (`src/models/catalog.model.js`)
1. Updated `mapDiscount()` function to include channel field:
   ```javascript
   channel: row.channel ?? 'all',
   ```

2. Updated `insertDiscount()` to handle channel parameter:
   ```javascript
   channel: data.channel ?? 'all'
   ```

3. Updated `updateDiscountRecord()` to handle channel updates:
   ```javascript
   channel: data.channel ?? 'all'
   ```

#### Service Changes (`src/services/catalog.service.js`)
1. Updated `createDiscount()` function to accept and validate channel:
   ```javascript
   channel: body.channel || 'all',
   ```

2. Updated `updateDiscount()` function to preserve/update channel:
   ```javascript
   channel: body.channel ?? existing.channel,
   ```

### Frontend

#### DiscountsPage Component (`src/features/marketing/DiscountsPage.jsx`)
1. Updated form state to include channel field:
   ```javascript
   const emptyForm = {
     // ... other fields
     channel: 'all',
   }
   ```

2. Added channel field to edit form:
   ```javascript
   channel: d.channel || 'all',
   ```

3. Updated save payload to include channel:
   ```javascript
   channel: form.channel || 'all',
   ```

4. Added channel dropdown to form UI:
   - Select between: "All Channels", "POS Only", "Website Only"
   - Placed after Type/Value fields
   - Includes helper text explaining channel application

5. Updated data table columns to display channel:
   - Shows human-readable labels (POS, Website, All Channels)
   - Positioned before Period column

## API Endpoints
All existing discount endpoints automatically support the new channel field:
- `POST /api/discounts` - Create discount with channel
- `PUT /api/discounts/:id` - Update discount channel
- `GET /api/discounts` - Fetches all discounts with channel info

## Backward Compatibility
- Existing discounts default to `channel: 'all'`
- No changes required to existing discount API consumers
- Database migration is safe (adds optional column with default)

## Testing Checklist
- [x] Database migration applies successfully
- [x] Backend syntax validates
- [x] Frontend builds without errors
- [x] New field persists in discount model mapping
- [x] CRUD operations include channel field
- [x] Form displays channel selector
- [x] Table displays channel values

## Usage Example

### Creating a POS-only discount:
```json
{
  "name": "POS 15% Off",
  "type": "percentage",
  "value": 15,
  "category": "All",
  "channel": "pos",
  "active": true,
  "startDate": "2024-12-01",
  "endDate": "2024-12-31"
}
```

### Creating a website-only discount:
```json
{
  "name": "Website 10% Off",
  "type": "percentage",
  "value": 10,
  "category": "All",
  "channel": "website",
  "active": true
}
```

## Next Steps (Future)
- Apply channel filtering when calculating discounts in pricing logic
- Add channel filtering to discount reports
- Create separate discount management views for POS vs Website teams
