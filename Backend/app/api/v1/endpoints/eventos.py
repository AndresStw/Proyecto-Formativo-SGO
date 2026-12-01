"""Eventos de cambios de pedidos, con la visibilidad del usuario autenticado."""

import asyncio
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials
from starlette.concurrency import run_in_threadpool

from app.api.dependencies import bearer_scheme, validar_usuario
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.session import SessionLocal
from app.repositories.pedidos import estados_para_eventos

router = APIRouter(prefix="/pedidos", tags=["Pedidos"])


def snapshot(credenciales: HTTPAuthorizationCredentials | None) -> list[dict]:
    with SessionLocal() as db:
        usuario = validar_usuario(db, credenciales, registrar_actividad=False)
        if usuario.role == UserRole.CLIENTE:
            raise HTTPException(status_code=403, detail="La cola está disponible para el personal.")
        return estados_para_eventos(db, usuario.role, usuario.id)


@router.get("/eventos")
async def eventos(
    request: Request,
    credenciales: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    inicial = await run_in_threadpool(snapshot, credenciales)

    async def enviar():
        anterior = inicial
        yield f"data: {json.dumps(inicial)}\n\n"
        while not await request.is_disconnected():
            await asyncio.sleep(2)
            try:
                actual = await run_in_threadpool(snapshot, credenciales)
            except HTTPException:
                yield "event: sesion-expirada\ndata: []\n\n"
                break
            if actual != anterior:
                anterior = actual
                yield f"data: {json.dumps(actual)}\n\n"
            else:
                yield ": conexión activa\n\n"

    return StreamingResponse(
        enviar(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
