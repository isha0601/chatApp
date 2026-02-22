# 🚀 NexChat — AWS EC2 Deployment Guide

## Prerequisites
- AWS account
- EC2 instance (Ubuntu 22.04 LTS recommended, t2.micro or higher)
- Key pair (.pem file) for SSH access
- Security Group configured (see Step 2)

---

## Step 1 — Launch EC2 Instance

1. Go to **AWS Console → EC2 → Launch Instance**
2. Choose **Ubuntu Server 22.04 LTS (HVM), SSD Volume Type**
3. Select instance type: `t2.micro` (Free Tier eligible)
4. Create or select a **Key Pair** — download the `.pem` file
5. Configure **Security Group** (next step)
6. Launch the instance

---

## Step 2 — Configure Security Group (Firewall)

In your Security Group, add these **Inbound Rules**:

| Type        | Protocol | Port | Source    | Purpose             |
|-------------|----------|------|-----------|---------------------|
| SSH         | TCP      | 22   | Your IP   | Remote access       |
| HTTP        | TCP      | 80   | 0.0.0.0/0 | Web traffic (Nginx) |
| HTTPS       | TCP      | 443  | 0.0.0.0/0 | SSL (optional)      |
| Custom TCP  | TCP      | 3000 | 0.0.0.0/0 | Node.js app (temp)  |

> **Note:** Port 3000 rule is for direct testing only.
> In production, use Nginx as a reverse proxy on port 80.

---

## Step 3 — Connect to Your EC2 Instance

```bash
# Fix permissions on your key file (Mac/Linux)
chmod 400 your-key.pem

# SSH into your instance
ssh -i your-key.pem ubuntu@YOUR_EC2_PUBLIC_IP
```

---

## Step 4 — Install Node.js & npm

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18.x (LTS)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node -v   # Should show v18.x.x
npm -v    # Should show 9.x.x
```

---

## Step 5 — Upload & Install the App

### Option A: Using SCP (upload from your local machine)
```bash
# From your LOCAL machine — upload the project folder
scp -i your-key.pem -r ./chat-app ubuntu@YOUR_EC2_PUBLIC_IP:/home/ubuntu/
```

### Option B: Using Git (if you pushed to GitHub)
```bash
# On the EC2 instance
sudo apt install -y git
git clone https://github.com/YOUR_USERNAME/chat-app.git
```

### Install Dependencies
```bash
cd /home/ubuntu/chat-app
npm install --production
```

---

## Step 6 — Install & Configure PM2 (Process Manager)

PM2 keeps your app running and restarts it if it crashes.

```bash
# Install PM2 globally
sudo npm install -g pm2

# Start the app using the ecosystem config
pm2 start ecosystem.config.js

# Save PM2 process list (so it restarts on reboot)
pm2 save

# Set PM2 to start on system boot
pm2 startup
# → Copy and run the command it outputs (sudo env PATH=...)

# Useful PM2 commands
pm2 status           # Check app status
pm2 logs nexchat     # View live logs
pm2 restart nexchat  # Restart app
pm2 stop nexchat     # Stop app
```

---

## Step 7 — Install Nginx as Reverse Proxy (Recommended)

Nginx forwards port 80 traffic to your Node.js app on port 3000.

```bash
# Install Nginx
sudo apt install -y nginx

# Create config for your app
sudo nano /etc/nginx/sites-available/nexchat
```

Paste this configuration:
```nginx
server {
    listen 80;
    server_name YOUR_EC2_PUBLIC_IP;  # Or your domain name

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;

        # Required for Socket.io WebSocket support
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }
}
```

```bash
# Enable the config
sudo ln -s /etc/nginx/sites-available/nexchat /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default  # Remove default config

# Test Nginx config
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
sudo systemctl enable nginx  # Auto-start on reboot
```

---

## Step 8 — (Optional) Add SSL with Let's Encrypt

If you have a domain name pointing to your EC2 IP:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

Follow the prompts — Certbot will automatically configure HTTPS.

---

## Step 9 — Test Your App 🎉

Open your browser and navigate to:
- **Direct Node.js:** `http://YOUR_EC2_PUBLIC_IP:3000`
- **Via Nginx (port 80):** `http://YOUR_EC2_PUBLIC_IP`
- **Health Check:** `http://YOUR_EC2_PUBLIC_IP/health`

---

## Troubleshooting

```bash
# Check app logs
pm2 logs nexchat

# Check Nginx logs
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log

# Check if app is running on port 3000
sudo ss -tlnp | grep 3000

# Restart everything
pm2 restart nexchat
sudo systemctl restart nginx
```

---

## Project Structure

```
chat-app/
├── server.js             # Main server (Express + Socket.io)
├── package.json          # Dependencies
├── ecosystem.config.js   # PM2 configuration
├── .gitignore
└── public/
    └── index.html        # Frontend chat UI
```

---

## Environment Variables

Set these on your EC2 instance if needed:

```bash
# Edit PM2 ecosystem config or set env vars directly
export PORT=3000
export NODE_ENV=production
```

---

## Quick Reference Commands

```bash
# Start app
pm2 start ecosystem.config.js

# Monitor
pm2 monit

# Restart after code change
pm2 restart nexchat

# View logs
pm2 logs nexchat --lines 50
```
