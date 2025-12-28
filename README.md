# ShelterAdmin Management System

A modern, responsive admin panel for managing shelter operations built with Next.js 16 and TypeScript.

## Features

- 🔐 **Authentication System** - Login with localStorage-based session management
- 📊 **Dashboard** - Overview with key metrics and statistics
- 🏠 **Shelter Management** - Add, edit, and manage shelter facilities
- 👥 **Employee Management** - Staff and supervisor management
- 🛏️ **Rooms & Beds** - Visual room and bed assignment system
- 👤 **Client Management** - Client information and status tracking
- 🖥️ **Machine Management** - Machine assignment with shelter limits
- 📦 **Stock Management** - Daily box tracking (income, out, waste)
- 🍽️ **Meals Management** - Roster, tracking, and reporting
- 📋 **Work Orders** - Maintenance and work order tracking
- 📝 **Complaint Management** - Client complaint tracking
- 📢 **Announcements** - System-wide announcements
- 📈 **Reports** - Occupancy and other reports

## Tech Stack

- **Framework:** Next.js 16.0.10 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS 4
- **State Management:** React Hooks (useState, useContext)
- **Storage:** Browser localStorage (frontend-only)

## Project Structure

```
shelterapp/
├── app/                    # Next.js App Router pages
│   ├── dashboard/         # Dashboard page
│   ├── shelters/          # Shelter management
│   ├── clients/           # Client management
│   ├── employees/         # Employee management
│   ├── machines/          # Machine management
│   ├── stock-management/  # Stock tracking
│   └── ...               # Other pages
├── components/            # Reusable components
│   ├── Sidebar.tsx       # Navigation sidebar
│   ├── DashboardLayout.tsx
│   └── ProtectedRoute.tsx
├── contexts/              # React contexts
│   └── AuthContext.tsx   # Authentication context
└── lib/                  # Utilities
    └── routes.ts         # Route definitions
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

The app will be available at `http://localhost:3900`

## Authentication

- **Demo Mode:** Use any email and password to login
- **Storage:** Authentication state is stored in browser localStorage
- **Session:** Persists across page refreshes

## Deployment

See `AAPANEL_DEPLOYMENT.md` for detailed deployment instructions to aaPanel.

### Quick Deploy to aaPanel

1. Upload project to `/www/wwwroot/your-domain.com/`
2. Install Node.js 18+ via aaPanel App Store
3. Run `npm install && npm run build`
4. Start with PM2: `pm2 start npm --name "shelterapp" -- start`
5. Configure Nginx reverse proxy to port 3900

## Important Notes

- **Frontend-Only:** This is a frontend-only application. No backend API is required.
- **Data Storage:** All data is stored in browser localStorage (client-side only)
- **No Database:** No database connection needed
- **Production Ready:** Can be deployed to any Node.js hosting environment

## Routes

All routes are defined in `lib/routes.ts`:
- `/` - Home (redirects to login or dashboard)
- `/login` - Login page
- `/dashboard` - Main dashboard
- `/shelters` - Shelter management
- `/clients` - Client management
- `/employees` - Employee management
- `/machines` - Machine management
- `/stock-management` - Stock tracking
- And more...

## Development

```bash
# Development mode with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint
```

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

Private project
