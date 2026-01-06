# Pace Calculator

## Project Overview
This repository contains a **microservices-based web platform** developed as part of a university group project.
The platform helps runners plan races and training using elevation-aware pacing, AI assistance, and personalized insights.

---

## Key Features
- Elevation-intelligent race pace calculation  
- Secure user authentication (login & signup)  
- AI-powered chatbot for running and training queries  
- Personalized training plan generation  
- PDF report generation for plans and results  

---

## Microservices Architecture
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

## Containerization & Infrastructure
- All microservices are **containerized using Docker**
- Services are orchestrated using **Docker Compose**
- A centralized **AWS RDS database** is used for persistent data storage
- Architecture supports scalability and independent service updates

---

## Tech Stack (High-Level)
- **Frontend:** HTML, CSS, JavaScript, Bootstrap  
- **Backend:** Python (Flask-based microservices)  
- **Containerization:** Docker, Docker Compose  
- **Database:** AWS RDS  
- **APIs:** REST
- **Routing** NGINX  

---

## Running the Project

This project is fully containerized using Docker. You only need Docker and Docker Compose installed to run it.

## General Steps

1. Clone the repository
2. Configure environment variables

## Prerequisites

- Docker
- Docker Compose

## Running the Project

From the root directory of the project, run the following commands:

```bash
docker compose build
docker compose up
``` 

These commands will build the Docker images and start all required containers.

## Restarting the Services

If the containers are already running and you want to restart the services, run:

```bash
docker compose down  
```

Then start them again with:

```bash
docker compose up  
```

The application should now be running successfully.

---

## Project Status
**The project has been successfully deployed and is currently live.**  

You can access the deployed application at the following link:
https://group2-web.com3033.csee-systems.com/

All core services are up and running, and the application can be accessed directly via the above URL.

---

## Team
This project is developed collaboratively as part of a university group project.

---

## License
This project is intended for **educational purposes only**.
