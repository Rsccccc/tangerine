# User Restriction Feature Setup

## Database Migration Required

You need to run the SQL migration file to add restriction functionality to your database.

### Steps:

1. **Open Supabase SQL Editor**
   - Go to your Supabase project dashboard
   - Navigate to the SQL Editor

2. **Run the Migration**
   - Open the file: `supabase/migrations/002_add_user_restrictions.sql`
   - Copy all the SQL code
   - Paste it into the Supabase SQL Editor
   - Click "Run" to execute

### What the Migration Does:

1. **Adds 3 new columns to the `users` table:**
   - `is_restricted` (boolean) - Whether the user is currently restricted
   - `restricted_until` (timestamp) - When the restriction expires (NULL = permanent)
   - `restriction_reason` (text) - Why the user was restricted

2. **Creates 2 new functions:**
   - `fn_restrict_user()` - Allows owners/admins to restrict users
   - `fn_unrestrict_user()` - Allows owners/admins to remove restrictions

3. **Updates the authentication function:**
   - `fn_authenticate()` - Now returns restriction info and checks if user is restricted during login

### Permissions:

- **Owner** can restrict/unrestrict admins and users (but not themselves)
- **Admin** can only restrict/unrestrict regular users
- **Users** cannot restrict anyone

### Features:

1. **Restrict User Modal:**
   - Choose temporary (with days) or permanent restriction
   - Provide a reason for the restriction
   - Reason and expiry date shown to user on login attempt

2. **User List:**
   - Shows "RESTRICTED" badge for restricted users
   - Shows expiry date or "Permanently restricted"
   - "Restrict" button for eligible users
   - "Unrestrict" button for restricted users

3. **Login Blocking:**
   - Restricted users see a message with:
     - Restriction expiry date (or "permanently restricted")
     - Reason for restriction
   - Cannot log in until restriction is removed or expires

### Testing:

1. Run the migration
2. Log in as owner or admin
3. Go to `/admin/users`
4. Click "Restrict" on a user
5. Set duration and reason
6. Try logging in as that user - should see restriction message
7. Click "Unrestrict" to remove the restriction

## Files Modified:

- `supabase/migrations/002_add_user_restrictions.sql` - Database migration
- `src/context/AuthContext.tsx` - Added restriction checking to login
- `src/app/admin/users.tsx` - Added restrict/unrestrict UI
- `src/components/ui/Modal.tsx` - Fixed to use Tangerine colors
