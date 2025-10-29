# Database Setup Instructions

## Prerequisites

1. Create a Supabase account at [supabase.com](https://supabase.com)
2. Create a new project in Supabase
3. Get your project URL and anon key from the project settings

## Setup Steps

### 1. Run Database Schema

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `schema.sql`
4. Run the SQL script to create all tables, indexes, and policies

### 2. Configure Environment Variables

Copy the environment template and fill in your Supabase credentials:

```bash
cp .env.example .env
```

Update the following variables in your `.env` file:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Test Database Connection

The application will automatically test the database connection on startup. Check the console logs for any connection errors.

## Database Schema

### Tables Created

- **users**: Stores user information from Google OAuth
- **grid_updates**: Stores all grid cell updates with timestamps
- **player_sessions**: Tracks user online status and cooldowns

### Security Features

- Row Level Security (RLS) enabled on all tables
- Policies ensure users can only access their own data
- Grid updates are publicly readable but only authenticated users can write

### Performance Optimizations

- Indexes on frequently queried columns
- Unique constraints to prevent duplicate data
- Automatic timestamp updates

## Troubleshooting

### Common Issues

1. **Connection Error**: Check your Supabase URL and anon key
2. **Permission Denied**: Ensure RLS policies are properly set up
3. **Table Not Found**: Run the schema.sql script in Supabase

### Testing Queries

You can test the database connection with these queries in Supabase SQL Editor:

```sql
-- Check if tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Check user count
SELECT COUNT(*) FROM users;

-- Check grid updates
SELECT COUNT(*) FROM grid_updates;
```
