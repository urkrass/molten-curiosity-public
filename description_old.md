Ambar Laboratory Inventory System: Project Overview
I have completed a thorough exploration of the Ambar Laboratory Inventory System. Below is a detailed breakdown of the project's structure, technology stack, and core functionality.

🔬 Project Purpose & Function
The system is designed to manage chemical laboratory inventories with a focus on safety compliance, waste tracking, and curriculum integration. It features automated GHS-based chemical compatibility checks to prevent unsafe storage and provides real-time updates for inventory changes.

🛠️ Technology Stack
Frontend: React 18 (Vite), Tailwind CSS, Framer Motion, NextUI (UI Library).
3D Visualization: Three.js, React Three Fiber, Spline (for 3D lab editing and storage views).
State Management:
Zustand: UI state and complex 3D editor state.
React Query: Server state caching and data fetching.
Context API: Global state for Auth, Safety, and Inventory.
Backend/Storage: Supabase (PostgreSQL, Realtime, Auth, RLS).
Testing: Vitest, React Testing Library.
📂 Folder Structure & Component Description

1. Core Application Structure
src/App.jsx: Main routing container using react-router-dom.
src/main.jsx: Application entry point.
src/index.css: Tailwind CSS styling and global tokens.
2. Feature Components (src/components/)
Dashboard.jsx: High-level overview of inventory metrics and safety alerts.
InventoryList.jsx: CRUD interface for managing chemicals, glassware, and equipment.
SafetyDashboard.jsx: Specialized view for monitoring chemical storage hazards.
WasteDashboard.jsx: Logging and manifest generation for hazardous waste.
Storeroom.jsx: Interactive visualization of storage locations.
LearningCentre.jsx: Educational portal for safety training and curriculum modules.
3d/: R3F components for immersive storage and equipment visualization.
lab-editor/: A 3D environment for designing and building laboratory layouts.
3. Logical Layers
src/domain/safety/: The "brain" of the application.
compatibilityRules.js: Defines GHS interaction matrices.
evaluateLocation.js: Determines if a chemical can safely be placed in a specific cabinet.
conflictDetails.js: Provides human-readable explanations for storage conflicts.
src/context/: Global providers for data consistency across the app (Auth, Safety, Inventory, Waste).
src/hooks/queries/: Encapsulated data fetching logic using React Query.
src/lib/repositories/: Abstraction layer for database interactions via Supabase.
4. Database & Infrastructure
supabase/: Contains SQL migrations and configuration for the database schema.
setup_db.js: A seeding script used to initialize the database with schema and sample data.
This project combines a robust domain model for chemical safety with a modern, high-performance frontend featuring 3D capabilities. Let me know if you would like me to dive deeper into any specific area!
