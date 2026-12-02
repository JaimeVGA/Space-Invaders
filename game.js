const { init, initKeys, keyPressed, GameLoop, Sprite, collides } = kontra;
const { canvas, context } = init('gameCanvas');
initKeys(); // Activa el evento que permite detectar las teclas

const PLAYER_SPEED = 320;   // Constante de velocidad horizontal (px/s)
const BULLET_SPEED = 520;   // Constante de velocidad vertical (px/s)
const FIRE_COOLDOWN = 0.25; // Tiempo mínimo entre disparos (segundos)

const ALIEN_ROWS = 4;
const ALIEN_COLS = 8;
const ALIEN_WIDTH = 36;
const ALIEN_HEIGHT = 24;
const ALIEN_GAP_X = 18;        // Separación horizontal entre aliens
const ALIEN_GAP_Y = 16;        // Separación vertical entre filas de aliens
const ALIEN_BASE_SPEED = 70;   // Velocidad horizontal inicial (px/s)
const ALIEN_DROP_Y = 22;       // Cuánto baja todo el bloque al rebotar
const SIDE_MARGIN = 16;        // Margen mínimo respecto a los bordes izquierdo y derecho

const ENEMY_BULLET_SPEED = 260;
const ENEMY_FIRE_INTERVAL = 1.2;

const MAX_WAVE_SPEED_MULTIPLIER = 2.2;
const MIN_ENEMY_FIRE_INTERVAL = 0.35;
const WAVE_FIRE_INTERVAL_STEP = 0.12;

const enemyBullets = [];
let enemyFireTime = ENEMY_FIRE_INTERVAL; // Contador para intervalo de disparos enemigos
const bullets = [];            // Arreglo donde se guardan los disparos activos
const aliens = [];             // Arreglo donde se guardan los aliens
let gameState = 'playing';     // Estado actual: 'playing' | 'gameover'
let lives = 3;                 // Vidas del jugador
let score = 0;                 // Puntuación acumulada
let alienDirection = 1;        // 1 = derecha, -1 = izquierda
let fireTimer = 0;             // Contador mutable para el cooldown
let wave = 1;                  // Oleada actual

// Función para subir la velocidad de los aliens según la oleada
function getCurrentAlienSpeed() {
    const waveMultiplier = Math.min(
        MAX_WAVE_SPEED_MULTIPLIER,
        1 + (wave - 1) * 0.12
    );
    return ALIEN_BASE_SPEED * waveMultiplier;
}

// Función para reducir el intervalo de disparo de los aliens según la oleada
function getCurrentEnemyFireInterval() {
    return Math.max(
        MIN_ENEMY_FIRE_INTERVAL,
        ENEMY_FIRE_INTERVAL - (wave - 1) * WAVE_FIRE_INTERVAL_STEP
    );
}

function reiniciarJuego() {
    score = 0;
    lives = 3;
    wave = 1;
    fireTimer = 0;
    enemyFireTime = getCurrentEnemyFireInterval();
    bullets.length = 0;
    enemyBullets.length = 0;
    jugador.x = canvas.width / 2 - jugador.width / 2;
    jugador.y = canvas.height - 55;
    crearFormacionAliens();
    gameState = 'playing';
}

function comprobarEstadoPartida() {
    const aliveAliens = aliens.filter((alien) => alien.isAlive());

    // Comprobar si algún alien vivo alcanzó la altura de la nave o se acabaron las vidas
    const invasionAlcanzada = aliveAliens.some(
        (alien) => alien.y + alien.height >= jugador.y
    );

    if (invasionAlcanzada || lives <= 0) {
        gameState = 'gameover';
        return;
    }

    // Subir de oleada al eliminar a todos los alienígenas y regenerar formación
    if (aliveAliens.length === 0) {
        wave += 1;
        bullets.length = 0;
        enemyBullets.length = 0;
        enemyFireTime = getCurrentEnemyFireInterval();
        crearFormacionAliens();
    }
}

function generaBalaEnemiga(x, y) {
    const disparoEnemigo = Sprite({
        x: x - 2.5,
        y: y,
        width: 5,
        height: 15,
        color: '#f43f5e',
        dy: ENEMY_BULLET_SPEED, // Velocidad positiva mueve la bala hacia abajo
        ttl: 100,
        update(dt) {
            this.advance(dt);

            // Si sale por el borde inferior del escenario, expira
            if (this.y > canvas.height) {
                this.ttl = 0;
            }
        }
    });

    enemyBullets.push(disparoEnemigo);
}

function actualizarDisparosEnemigos(dt) {
    if (enemyFireTime > 0) {
        enemyFireTime -= dt;
        return;
    }

    enemyFireTime = getCurrentEnemyFireInterval();

    const aliveAliens = aliens.filter((alien) => alien.isAlive());
    if (aliveAliens.length === 0) return;

    const randomIndex = Math.floor(Math.random() * aliveAliens.length);
    const shooter = aliveAliens[randomIndex];

    generaBalaEnemiga(
        shooter.x + shooter.width / 2,
        shooter.y + shooter.height
    );
}

function limpiarProyectiles(lista) {
    for (let i = lista.length - 1; i >= 0; i--) {
        if (!lista[i].isAlive()) {
            lista.splice(i, 1);
        }
    }
}

function comprobarColisiones() {
    // 1. Balas del jugador contra aliens vivos
    for (let i = 0; i < bullets.length; i++) {
        const bullet = bullets[i];
        if (!bullet.isAlive()) continue;

        for (let j = 0; j < aliens.length; j++) {
            const alien = aliens[j];
            if (!alien.isAlive()) continue;

            if (collides(bullet, alien)) {
                bullet.ttl = 0;
                alien.ttl = 0;
                score += 100;
                break;
            }
        }
    }

    // 2. Balas enemigas contra el jugador
    for (let i = 0; i < enemyBullets.length; i++) {
        const eBullet = enemyBullets[i];
        if (!eBullet.isAlive()) continue;

        if (collides(eBullet, jugador)) {
            eBullet.ttl = 0;
            lives -= 1;
        }
    }

    // 3. Limpia proyectiles expirados
    limpiarProyectiles(bullets);
    limpiarProyectiles(enemyBullets);
}

function GenerarBala(x, y) {
    const disparo = Sprite({
        x: x - 2,
        y: y - 14,
        width: 4,
        height: 14,
        color: '#fff',
        dy: -BULLET_SPEED,
        ttl: 90,
        update(dt) {
            this.advance(dt);

            if (this.y + this.height < 0) {
                this.ttl = 0;
            }
        }
    });

    bullets.push(disparo);
}

function crearFormacionAliens() {
    aliens.length = 0;
    alienDirection = 1;

    const totalFormationWidth =
        ALIEN_COLS * ALIEN_WIDTH + (ALIEN_COLS - 1) * ALIEN_GAP_X;
    const startX = (canvas.width - totalFormationWidth) / 2;
    const startY = 60;

    const rowColors = ['#f43f5e', '#fb923c', '#a855f7', '#22c55e'];

    for (let row = 0; row < ALIEN_ROWS; row++) {
        for (let col = 0; col < ALIEN_COLS; col++) {
            const alien = Sprite({
                x: startX + col * (ALIEN_WIDTH + ALIEN_GAP_X),
                y: startY + row * (ALIEN_HEIGHT + ALIEN_GAP_Y),
                width: ALIEN_WIDTH,
                height: ALIEN_HEIGHT,
                color: rowColors[row % rowColors.length],
                ttl: Infinity
            });

            aliens.push(alien);
        }
    }
}

function actualizarAliens(dt) {
    const aliveAliens = aliens.filter((alien) => alien.isAlive());
    if (aliveAliens.length === 0) {
        return;
    }

    const totalAliens = ALIEN_ROWS * ALIEN_COLS;
    const speedBoost = 1 + (totalAliens - aliveAliens.length) * 0.04;
    const stepX = alienDirection * getCurrentAlienSpeed() * speedBoost * dt;

    let hitEdge = false;
    for (let i = 0; i < aliveAliens.length; i++) {
        const alien = aliveAliens[i];
        const nextX = alien.x + stepX;

        if (alienDirection === 1 && nextX + alien.width >= canvas.width - SIDE_MARGIN) {
            hitEdge = true;
            break;
        }
        if (alienDirection === -1 && nextX <= SIDE_MARGIN) {
            hitEdge = true;
            break;
        }
    }

    if (hitEdge) {
        alienDirection *= -1;
        for (let i = 0; i < aliveAliens.length; i++) {
            aliveAliens[i].y += ALIEN_DROP_Y;
        }
    } else {
        for (let i = 0; i < aliveAliens.length; i++) {
            aliveAliens[i].x += stepX;
        }
    }
}

const jugador = Sprite({
    x: canvas.width / 2 - 22,
    y: canvas.height - 55,
    width: 44,
    height: 22,
    color: '#c01414ff',
    update(dt) {
        this.dx = 0;

        if (keyPressed('arrowleft') || keyPressed('ArrowLeft') || keyPressed('a') || keyPressed('KeyA')) {
            this.dx = -PLAYER_SPEED;
        }
        if (keyPressed('arrowright') || keyPressed('ArrowRight') || keyPressed('d') || keyPressed('KeyD')) {
            this.dx = PLAYER_SPEED;
        }

        this.advance(dt);

        if (this.x < 0) {
            this.x = 0;
        } else if (this.x + this.width > canvas.width) {
            this.x = canvas.width - this.width;
        }

        if (fireTimer > 0) {
            fireTimer -= dt;
        }

        const disparar =
            keyPressed('space') || keyPressed('Space') || keyPressed('ArrowUp') || keyPressed('KeyW');

        if (disparar && fireTimer <= 0) {
            const centerX = this.x + this.width / 2;
            GenerarBala(centerX, this.y);
            fireTimer = FIRE_COOLDOWN;
        }
    }
});

crearFormacionAliens();

const loop = GameLoop({
    update(dt) {
        if (gameState === 'playing') {
            jugador.update(dt);
            actualizarAliens(dt);
            actualizarDisparosEnemigos(dt);

            for (let i = 0; i < bullets.length; i++) {
                bullets[i].update(dt);
            }
            for (let i = 0; i < enemyBullets.length; i++) {
                enemyBullets[i].update(dt);
            }

            comprobarColisiones();
            comprobarEstadoPartida();
        } else if (gameState === 'gameover') {
            if (keyPressed('r') || keyPressed('KeyR')) {
                reiniciarJuego();
            }
        }
    },
    render() {
        context.clearRect(0, 0, canvas.width, canvas.height);

        context.fillStyle = '#e5e7eb';
        context.font = '16px monospace';
        context.fillText(
            `Puntos: ${score}   Vidas: ${lives}   Oleada: ${wave}`,
            16,
            28
        );

        jugador.render();

        for (let i = 0; i < bullets.length; i++) {
            bullets[i].render();
        }
        for (let i = 0; i < enemyBullets.length; i++) {
            enemyBullets[i].render();
        }
        for (let i = 0; i < aliens.length; i++) {
            if (aliens[i].isAlive()) {
                aliens[i].render();
            }
        }

        if (gameState === 'gameover') {
            context.fillStyle = 'rgba(0, 0, 0, 0.72)';
            context.fillRect(0, 0, canvas.width, canvas.height);

            context.fillStyle = '#f43f5e';
            context.font = 'bold 36px monospace';
            context.textAlign = 'center';
            context.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);

            context.fillStyle = '#e5e7eb';
            context.font = '18px monospace';
            context.fillText(
                `Puntos: ${score} | Oleada: ${wave} - Pulsa R para reiniciar`,
                canvas.width / 2,
                canvas.height / 2 + 24
            );
            context.textAlign = 'left';
        }
    }
});

loop.start();