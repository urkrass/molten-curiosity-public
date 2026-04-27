# Ambar Laboratory Inventory System

A modern, secure, and efficient inventory management system designed for chemical laboratories. Built with React, Supabase, and Tailwind CSS.

## 🚀 Features

- **Inventory Management**: Track reagents, glassware, and equipment with ease.
- **Safety First**: Automated GHS-based chemical compatibility checks to prevent unsafe storage.
- **Waste Tracking**: hazardous waste logging and manifest generation.
- **Curriculum Integration**: Manage learning modules and experiment requirements.
- **Real-time Updates**: Live inventory changes powered by Supabase Realtime.

## 🛠️ Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Framer Motion
- **Backend**: Supabase (PostgreSQL, Auth, Realtime)
- **Testing**: Vitest, React Testing Library
- **Icons**: Lucide React

## 📦 Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/molten-curiosity.git
   cd molten-curiosity
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Environment Setup**
   Create a `.env` file in the root directory:

    ```env
    VITE_SUPABASE_URL=your_supabase_url
    VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
    VITE_APP_ENV=development
    VITE_ALLOW_PROD_DESTRUCTIVE=false
    VITE_HEALTH_STORAGE_MODE=server
    VITE_HEALTH_STORAGE_BUCKET=health-probes
    VITE_HEALTH_STORAGE_PATH=health/heartbeat.txt
    SYNTHETIC_USER_EMAIL=synthetic-admin@example.com
    SYNTHETIC_USER_PASSWORD=StrongPassword123!
    INTEGRITY_USER_EMAIL=integrity-admin@example.com
    INTEGRITY_USER_PASSWORD=StrongPassword123!
    DATABASE_URL=your_postgresql_connection_string
    ```

4. **Initialize Database**
   Run the seeding script to set up schema and initial data:

   ```bash
   node setup_db.js
   ```

## 🏃‍♂️ Running the App

Start the development server:

```bash
npm run dev
```

Run the master-admin control plane in a separate terminal so the Admin Console can reach the local edge runtime:

```bash
npm run dev:control-plane
```

`npm run dev:control-plane` starts the local Supabase stack when needed and then serves the edge functions required by the Admin Console. If this process is not running, control-plane actions stay disabled in the UI and show an inline runtime warning instead of a generic edge-function non-2xx failure.

Run tests:

```bash
npm test
```

## 🛡️ Safety Module

The safety module automatically checks for chemical incompatibilities based on GHS codes.

- **Rules**: Defined in `src/data/compatibilityRules.js`.
- **Logic**: Items are checked against their storage location's contents. If an incompatible pair (e.g., Oxidizer + Flammable) is detected, an alert is raised.

## 🤝 Contributing

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

Distributed under the MIT License.
