# CampusTrace — Campus Lost & Found Platform

A full-stack campus Lost & Found web application built with **React**, **Material UI**, and **Firebase (Google Authentication + Realtime Database)** featuring Smart Image & Context Matching, real-time Finder-Owner handover chat, and a community points leaderboard.

## Features
- **Google Authentication:** Mandatory sign-in with Google accounts.
- **Smart Image & Context Matching:** Automatically compares uploaded item photos and descriptions against active lost item reports.
- **Live Finder-Owner Chat:** Instant messaging drawer opened when an item is marked as found.
- **Community Points & Leaderboard:** Verified handovers award `+1` point to the finder's profile in real time.
- **Admin Console:** Role-based moderation tools configured via environment variables.

## Quick Setup
1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Firebase project values and admin email.
3. Run the development server:
   ```bash
   npm run dev
   ```
