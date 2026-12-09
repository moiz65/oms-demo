# Testing Guide: Discount Channel Feature

## Prerequisites
- Database migration 039 has been applied
- Backend is running
- Frontend is accessible

## Manual Testing Steps

### 1. Start the Application
```bash
# Terminal 1: Backend
cd restaurant-admin/backend
npm run dev

# Terminal 2: Frontend (if not in dev mode)
cd restaurant-admin/frontend
npm run dev
```

### 2. Test Creating a POS Discount
1. Navigate to Marketing > Discounts in the admin panel
2. Click "Add Discount"
3. Fill in the form:
   - Name: "POS Only 20% Off"
   - Type: "Percentage"
   - Value: "20"
   - Channel: "POS Only" ← **NEW FIELD**
   - Categories: "All categories"
   - Start date: (today)
   - End date: (30 days from now)
4. Click Save
5. Verify the discount appears in the table with "POS" in the Channel column

### 3. Test Creating a Website Discount
1. Click "Add Discount"
2. Fill in the form:
   - Name: "Website 15% Off"
   - Type: "Percentage"
   - Value: "15"
   - Channel: "Website Only" ← **NEW FIELD**
   - Other fields as desired
3. Click Save
4. Verify the discount appears with "Website" in Channel column

### 4. Test Creating an All Channels Discount
1. Click "Add Discount"
2. Fill in the form:
   - Name: "Universal 10% Off"
   - Type: "Fixed"
   - Value: "100"
   - Channel: "All Channels" ← **NEW FIELD** (default)
   - Other fields as desired
3. Click Save
4. Verify the discount appears with "All Channels" in Channel column

### 5. Test Editing a Discount
1. Click the pencil icon on any discount
2. Verify the Channel dropdown is populated with the current value
3. Change the channel to a different option
4. Click Save
5. Verify the channel is updated in the table

### 6. Database Verification
Run this SQL to verify data is persisted correctly:
```sql
SELECT id, name, channel, type, value, active 
FROM discounts 
ORDER BY created_at DESC 
LIMIT 10;
```

Expected output should show:
- `channel` column present
- Values like 'pos', 'website', 'all'
- Example:
  ```
  id      | name                | channel | type       | value | active
  disc123 | POS Only 20% Off   | pos     | percentage | 20    | 1
  disc124 | Website 15% Off    | website | percentage | 15    | 1
  disc125 | Universal 10% Off  | all     | fixed      | 100   | 1
  ```

### 7. API Testing
Test the API endpoints with curl or Postman:

#### Create discount with channel:
```bash
curl -X POST http://localhost:5000/api/discounts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "API Test POS Discount",
    "type": "percentage",
    "value": 25,
    "channel": "pos",
    "category": "All",
    "active": true
  }'
```

#### Get all discounts (should include channel):
```bash
curl http://localhost:5000/api/discounts \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Expected response includes channel field:
```json
{
  "id": "disc123",
  "name": "API Test POS Discount",
  "type": "percentage",
  "value": 25,
  "channel": "pos",
  "category": "All",
  "active": true
}
```

#### Update discount channel:
```bash
curl -X PUT http://localhost:5000/api/discounts/disc123 \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "website"
  }'
```

## Expected Behavior

### Form Validation
- Channel field defaults to "All Channels"
- All three options (All Channels, POS Only, Website Only) are selectable
- Saving with any channel value should work

### Display
- Discount table shows human-readable channel names
- Channel column appears in the data table
- Channel is maintained through edit operations

### Database
- New discounts created get the specified channel value
- Existing discounts (before migration) show as 'all' (default)
- Channel value persists on updates

## Troubleshooting

### Channel field not visible in form
- Clear browser cache
- Rebuild frontend: `npm run build`
- Restart frontend dev server

### Channel not persisting in database
- Verify migration 039 was applied: Check if `discounts` table has `channel` column
- Check backend console for errors
- Verify database connection is active

### Incorrect channel value displayed
- Verify data in database: `SELECT channel FROM discounts WHERE id = 'xxx';`
- Check API response includes channel field
- Clear Redux store state if using browser dev tools

## Success Criteria
✓ Channel field appears in Discounts form
✓ Can create discounts with POS/Website/All channels
✓ Channel value displays correctly in table
✓ Channel persists on edit
✓ Database stores channel values correctly
✓ API returns channel in responses
✓ No console errors in browser
✓ No server-side errors in logs
