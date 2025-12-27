# EISS Pace Calculator Platform

## 📌 Project Overview
This repository contains a **microservices-based web platform** developed as part of a university group project.
The platform helps runners plan races and training using elevation-aware pacing, AI assistance, and personalized insights.

---

## 🎯 Key Features
- Elevation-intelligent race pace calculation  
- Secure user authentication (login & signup)  
- AI-powered chatbot for running and training queries  
- Personalized training plan generation  
- PDF report generation for plans and results  

---

## 🧩 Microservices Architecture
The system follows a **containerized microservices architecture**, where each service is independently developed and deployed.

### Core Microservices
- **Frontend Gateway** – Main UI and navigation  
- **Authentication Service** – User login and registration  
- **Pace Calculator Service** – Event-based pace calculation  
- **Training Plan Service** – Personalized training schedules  
- **PDF Converter Service** – Downloadable reports  
- **AI Chatbot Service** – Interactive running assistant  

Each microservice communicates via REST APIs and runs in its own Docker container.

---

## 🐳 Containerization & Infrastructure
- All microservices are **containerized using Docker**
- Services are orchestrated using **Docker Compose**
- A centralized **AWS RDS database** is used for persistent data storage
- Architecture supports scalability and independent service updates

---

## 🛠️ Tech Stack (High-Level)
- **Frontend:** HTML, CSS, JavaScript, Bootstrap  
- **Backend:** Python (Flask-based microservices)  
- **Containerization:** Docker, Docker Compose  
- **Database:** AWS RDS  
- **APIs:** REST  

---

## ▶️ Running the Project (Basic)
Detailed setup instructions will be added later.

General steps:
1. Clone the repository  
2. Configure environment variables  
3. Run all services using Docker Compose  
4. Access the application via the frontend service  

---

## 📅 Project Status
🚧 **In Development**  
Further documentation, screenshots, and deployment details will be added.

---

## 👥 Team
This project is developed collaboratively as part of a university group project.

---

## 📄 License
This project is intended for **educational purposes only**.
