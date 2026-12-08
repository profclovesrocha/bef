\*BACKEND

cd C:\Projetos\CidadeEmFoco\backend
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload

\*FRONTEND

cd C:\Projetos\CidadeEmFoco\frontend
ng serve

\*ENDEREÇOS

Site: http://localhost:4200
Documentação da API (Swagger): http://127.0.0.1:8000/docs
Healthcheck: http://127.0.0.1:8000/saude
