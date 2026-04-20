# Astra Foundation Setup

This implementation plan outlines the first step of building the Astra React app, focusing entirely on the foundation setup, folder structure, routing, and a clean, responsive layout.

## 1. Setup Commands

We will need to install the required dependencies. I will execute the following commands in the `astra` project directory:
```bash
# Install React Router for navigation
npm install react-router-dom

# Install Tailwind CSS and its Vite plugin (Tailwind v4)
npm install tailwindcss @tailwindcss/vite

# Install lucide-react for placeholder icons (sidebar, user avatar)
npm install lucide-react
```

## 2. Folder Structure

We will restructure the `src/` directory to follow a clean, modular pattern:
```
src/
├── components/
│   ├── common/
│   │   └── ProtectedRoute.jsx
│   └── layout/
│       ├── MainLayout.jsx
│       ├── Sidebar.jsx
│       └── Topbar.jsx
├── context/
│   └── ThemeContext.jsx
├── pages/
│   ├── Auth/
│   │   ├── Login.jsx
│   │   └── Signup.jsx
│   ├── Dashboard/
│   │   └── Dashboard.jsx
│   ├── Planner/
│   │   └── Planner.jsx
│   ├── Sessions/
│   │   └── Sessions.jsx
│   ├── Analytics/
│   │   └── Analytics.jsx
│   ├── Assistant/
│   │   └── Assistant.jsx
│   └── Profile/
│       └── Profile.jsx
├── routes/
│   └── AppRoutes.jsx
├── index.css
├── main.jsx
└── App.jsx
```

## 3. Code Changes (Proposed)

### [MODIFY] `vite.config.js`
Add `@tailwindcss/vite` plugin to process Tailwind CSS.

### [MODIFY] `src/index.css`
Replace contents with Tailwind v4 initialization:
```css
@import "tailwindcss";

@theme {
  --color-primary: #3B82F6;
  --color-accent: #14B8A6;
}

@custom-variant dark (&:where(.dark, .dark *));

body {
  @apply bg-slate-50 text-slate-900 transition-colors duration-200;
}

.dark body {
  @apply bg-slate-900 text-slate-50;
}
```

### [NEW] `src/context/ThemeContext.jsx`
Manages standard light/dark mode by reading from `localStorage` and toggling the `dark` class on the `<html element>`.

### [NEW] Layout Components (`src/components/layout/`)
- **MainLayout.jsx**: Combines Sidebar, Topbar, and the main `<main>` content area. Uses flexbox to ensure everything spans the right dimensions.
- **Sidebar.jsx**: Incorporates routing (`NavLink`) linking to all main features. Placeholder logo for Astra.
- **Topbar.jsx**: Includes theme toggle and a placeholder avatar.

### [NEW] `src/components/common/ProtectedRoute.jsx`
A wrapper that simply passes through `children` for now.

### [NEW] Pages (`src/pages/*/*.jsx`)
Each placeholder page will contain a simple, clean UI utilizing a subtle border/rounded-card approach to match the "Notion + Duolingo" vibe, using `p-6`, `rounded-xl`, and `border border-slate-200 dark:border-slate-800`.

### [NEW] `src/routes/AppRoutes.jsx`
Sets up `<BrowserRouter>` with specific routes mapping to the page components.

### [MODIFY] `src/App.jsx`
Wraps the components with `ThemeProvider` and renders `AppRoutes`.

## 4. How Everything Connects

- **Theme**: The `ThemeProvider` wraps the entire app, reading the user's local storage to apply/remove the `dark` class on the root HTML tag. Topbar toggles this context.
- **Routing**: `AppRoutes` manages URLs. Navigation is triggered via `NavLink`s inside the `Sidebar`.
- **Layout**: For non-auth routes, `MainLayout` wraps the targeted page component. The left side is occupied by the `Sidebar`, and the right side has a vertical layout of the `Topbar` followed by the page content.
- **Styling**: Tailwind's utility classes are utilized throughout, applying smooth layout via `flex`, elegant spacing (`p-4`, `p-6`), and using our `blue-500` and `teal-500` references contextually. Everything adheres to `dark:` utility variants.

## User Action Required

Would you like me to proceed with executing this scaffold and creating all the files in your workspace automatically?
