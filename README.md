# Kiwi Coast FI Planner

An interactive personal finance scenario planning tool for couples focused on Coast FI and semi-retirement projections, specifically tailored for the New Zealand context.

## Features

- **Personalized Projections:** Plan for two people with different retirement ages and Superannuation start dates.
- **Coast FI Tracking:** See if you have enough to "coast" to retirement without further contributions.
- **Monte Carlo Simulations:** Model market volatility and see your probability of success.
- **Scenario Overrides:** Manually adjust spending, income, or investment balances for specific years.
- **NZ Superannuation integration:** Automatically factors in NZ Super (with optional inflation adjustments).
- **Export Options:** Download your projections as a PDF report or CSV data.

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd kiwi-coast-fi-planner
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

## Deployment

### Vercel

This project is ready to be deployed to Vercel. Simply connect your GitHub repository to Vercel, and it will automatically detect the Vite configuration.

**Environment Variables:**

If you use any AI features (if implemented in the future), ensure you set `GEMINI_API_KEY` in your Vercel project settings.

## Technologies Used

- **React 19**
- **Vite**
- **Tailwind CSS**
- **Lucide React** (Icons)
- **Recharts** (Visualizations)
- **jsPDF** (Reporting)
- **Motion** (Animations)
