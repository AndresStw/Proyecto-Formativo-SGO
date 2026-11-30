param(
    [string]$BaseBackend,
    [string]$BaseFrontend
)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSVersion.Major -ge 7) {
    $PSNativeCommandUseErrorActionPreference = $false
}

function Resolver-Commit([string]$Referencia) {
    $commit = git rev-parse --verify "${Referencia}^{commit}"
    if ($LASTEXITCODE -ne 0) {
        throw "Git no reconoce el commit o la referencia '$Referencia'."
    }
    return $commit
}

$temporal = $null
Push-Location -LiteralPath $PSScriptRoot

try {
    $rama = git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $rama -cne 'Develop') {
        throw 'Guarda este script en la raiz del repositorio y activa la rama Develop.'
    }

    if (-not (Test-Path -LiteralPath 'Backend/app/main.py' -PathType Leaf) -or
        -not (Test-Path -LiteralPath 'Frontend-Customer/package.json' -PathType Leaf)) {
        throw 'Faltan Backend/app/main.py o Frontend-Customer/package.json en la raiz.'
    }

    $refs = @(
        'refs/heads/Backend:refs/remotes/origin/Backend'
        'refs/heads/feature/customer-experience-v4:refs/remotes/origin/feature/customer-experience-v4'
    )
    git fetch origin @refs
    if ($LASTEXITCODE -ne 0) {
        throw 'Fallo la descarga de las ramas de origen.'
    }

    $backendInicial = 'e6e78f3796447ee6dbd93568521a93ecc6769ffd'
    if (Test-Path -LiteralPath 'Backend/migrations/versions/b3f1c8a2d904_pedido_mesero_usuario_nullable.py') {
        $backendInicial = 'de567a7a45f314b96869093124bd5f75ec78b16c'
    }

    $frontendInicial = '49f5e5620326e846e93006a3d502753db68682a2'
    if ((Test-Path -LiteralPath 'Frontend-Customer/src/api/apiClient.js') -and
        (Test-Path -LiteralPath 'Frontend-Customer/src/services/reservas.js') -and
        (Test-Path -LiteralPath 'Frontend-Customer/src/pages/RecuperarClave.jsx')) {
        $frontendInicial = '0f2d45035cfc6f7f0f906d7ff7a2b49691de80d4'
    }

    $rutaFrontend = "Trimestre IV/SaborCale$([char]0x00F1)oSGO"

    $componentes = @(
        @{
            Carpeta = 'Backend'
            Remota = 'origin/Backend'
            Clave = 'sgo-sync.backend-base'
            Base = $BaseBackend
            Inicial = $backendInicial
            Opciones = @()
            Rutas = @(
                '.env.example', 'alembic.ini', 'app', 'migrations',
                'requirements.txt', 'scripts', 'tests'
            )
        }
        @{
            Carpeta = 'Frontend-Customer'
            Remota = 'origin/feature/customer-experience-v4'
            Clave = 'sgo-sync.frontend-base'
            Base = $BaseFrontend
            Inicial = $frontendInicial
            Opciones = @("--relative=$rutaFrontend")
            Rutas = @(
                $rutaFrontend
                ":(exclude,glob)$rutaFrontend/.env*"
                ":(exclude,glob)$rutaFrontend/node_modules/**"
                ":(exclude,glob)$rutaFrontend/dist/**"
                ":(exclude,glob)$rutaFrontend/dist-ssr/**"
            )
        }
    )

    $temporal = Join-Path ([IO.Path]::GetTempPath()) ("sgo-sync-" + [guid]::NewGuid())
    New-Item -ItemType Directory -Path $temporal | Out-Null

    foreach ($componente in $componentes) {
        $base = $componente.Base
        if (-not $base) {
            $base = git config --local --get $componente.Clave
        }
        if (-not $base) {
            $base = $componente.Inicial
            Write-Host "Base inicial de $($componente.Carpeta): $($base.Substring(0, 7))."
        }

        $origen = Resolver-Commit $base
        $destino = Resolver-Commit $componente.Remota
        $parche = Join-Path $temporal "$($componente.Carpeta).patch"
        $opciones = $componente.Opciones
        $rutas = $componente.Rutas
        $configDiff = @(
            '--binary', '--no-color', '--no-ext-diff', '--no-textconv',
            '--src-prefix=a/', '--dst-prefix=b/'
        )

        git diff @configDiff "--output=$parche" @opciones $origen $destino -- @rutas
        if ($LASTEXITCODE -ne 0) {
            throw "Fallo la comparacion de $($componente.Carpeta)."
        }

        $componente.Destino = $destino
        $componente.Parche = $parche
        $componente.TieneCambios = (Get-Item -LiteralPath $parche).Length -gt 0

        if ($componente.TieneCambios) {
            git apply --check "--directory=$($componente.Carpeta)" $parche
            if ($LASTEXITCODE -ne 0) {
                throw "Revisa el archivo indicado en $($componente.Carpeta) o confirma el commit base."
            }
        }
    }

    foreach ($componente in $componentes) {
        if ($componente.TieneCambios) {
            git apply "--directory=$($componente.Carpeta)" $componente.Parche
            if ($LASTEXITCODE -ne 0) {
                throw "Fallo la aplicacion en $($componente.Carpeta)."
            }
        }

        git config --local $componente.Clave $componente.Destino
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo registrar la base de $($componente.Carpeta)."
        }

        $estado = if ($componente.TieneCambios) { 'actualizado' } else { 'sin cambios de origen' }
        Write-Host "$($componente.Carpeta): $estado ($($componente.Destino.Substring(0, 7)))."
    }
} finally {
    if ($temporal -and (Test-Path -LiteralPath $temporal)) {
        Remove-Item -LiteralPath $temporal -Recurse -Force
    }
    Pop-Location
}