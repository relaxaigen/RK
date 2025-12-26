# R.K. Warranty Management System

A comprehensive warranty management system with customer and admin panels, featuring warranty activation, claims management, and a credit system.

## Features

### Customer Features
- **Registration & Authentication**: Mobile number + OTP verification
- **Warranty Activation**: Upload product photo and enter serial number (3 months warranty)
- **Warranty Extension**: Extend warranty by 1, 2, or 3 months
- **Claim Submission**: Submit claims with product image, 15-second video, and UPI details
- **Dashboard**: View warranty status, remaining days, and claim status

### Admin Features
- **Dashboard**: View statistics (users, warranties, claims, credit balance)
- **Warranty Management**: View and filter all warranties
- **Claim Management**: Approve or reject claims with uploaded media
- **Credit System**: 
  - +9 credits when warranty is activated
  - -9 credits when claim is approved (once per warranty)
  - View credit ledger with transaction history

## Tech Stack

- **Frontend**: React with TypeScript
- **Backend**: Node.js with Express
- **Database**: SQLite
- **Authentication**: JWT tokens
- **File Upload**: Multer

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. **Install dependencies**:
   ```bash
   npm run install-all
   ```

2. **Set up environment variables**:
   ```bash
   cd server
   cp .env.example .env
   ```
   Edit `.env` and set your `JWT_SECRET` and `PORT` if needed.

3. **Create admin user**:
   ```bash
   cd server
   node scripts/create-admin.js <mobile_number> <password>
   ```
   Example:
   ```bash
   node scripts/create-admin.js 9999999999 admin123
   ```

4. **Start the application**:
   ```bash
   npm run dev
   ```
   This will start both the backend (port 5000) and frontend (port 3000) servers.

### Manual Setup (if needed)

**Backend**:
```bash
cd server
npm install
npm run dev
```

**Frontend**:
```bash
cd client
npm install
npm start
```

## Usage

1. **Access the application**: Open http://localhost:3000 in your browser

2. **Register as Customer**:
   - Click "Register"
   - Enter mobile number and click "Send OTP"
   - Enter the OTP (check console for demo OTP)
   - Set password and complete registration

3. **Login as Admin**:
   - Use the mobile number and password you set when creating the admin user

4. **Activate Warranty** (Customer):
   - Login and go to "Activate Warranty"
   - Upload product image
   - Enter serial number
   - Warranty is activated for 3 months

5. **Submit Claim** (Customer):
   - Go to warranty details
   - Click "Submit Claim"
   - Upload product image, video proof (15 seconds), and UPI details

6. **Manage Claims** (Admin):
   - Go to "Claims" section
   - View claim details including images and videos
   - Approve or reject claims

## API Endpoints

### Authentication
- `POST /api/auth/send-otp` - Send OTP
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login
- `POST /api/auth/forgot-password` - Send reset OTP
- `POST /api/auth/reset-password` - Reset password
- `GET /api/auth/me` - Get current user

### Warranty (Customer)
- `GET /api/warranty/dashboard` - Get user warranties
- `POST /api/warranty/activate` - Activate warranty
- `POST /api/warranty/extend/:id` - Extend warranty
- `GET /api/warranty/:id` - Get warranty details

### Claims (Customer)
- `POST /api/claim/submit` - Submit claim
- `GET /api/claim/my-claims` - Get user claims
- `GET /api/claim/:id` - Get claim details

### Admin
- `GET /api/admin/dashboard` - Get dashboard stats
- `GET /api/admin/warranties` - Get all warranties
- `GET /api/admin/claims` - Get all claims
- `POST /api/admin/claims/:id/approve` - Approve claim
- `POST /api/admin/claims/:id/reject` - Reject claim

### Credits
- `GET /api/credit/balance` - Get credit balance
- `GET /api/credit/ledger` - Get credit ledger

## Database Schema

- **users**: User accounts (customers and admins)
- **otps**: OTP verification records
- **warranties**: Warranty records
- **claims**: Claim submissions
- **credits**: Credit transaction ledger
- **credit_balance**: Current credit balance cache

## Notes

- OTP is currently logged to console for demo purposes. In production, integrate with an SMS service (e.g., Twilio, AWS SNS).
- File uploads are stored in `server/uploads/` directory
- Database file is created automatically at `server/database.sqlite`
- Video duration validation should be implemented on the client side (15 seconds max)

## Security Considerations

- Change `JWT_SECRET` in production
- Implement rate limiting for OTP requests
- Add file size and type validation
- Use environment variables for sensitive data
- Consider using PostgreSQL or MySQL for production

## License

ISC

