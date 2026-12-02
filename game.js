const { init, initKeys, keyPressed, GameLoop, Sprite } = kontra;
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

const bullets = [];            // Arreglo donde se guardan los disparos activos
const aliens = [];             // Arreglo donde se guardan los aliens
let alienDirection = 1;        // 1 = derecha, -1 = izquierda
let fireTimer = 0;             // Contador mutable para el cooldown

function GenerarBala(x, y) {
    // Crea el proyectil centrado horizontalmente y justo arriba de la nave
    const disparo = Sprite({
        x: x - 2,
        y: y - 14,
        width: 4,
        height: 14,
        color: '#fff',
        dy: -BULLET_SPEED, // Velocidad negativa mueve la bala hacia arriba
        ttl: 55,
        update(dt) {
            this.advance(dt);

            // Si sale por el borde superior del canvas, expira
            if (this.y + this.height < 0) {
                this.ttl = 0;
            }
        }
    });

    // Guarda la bala en el arreglo para actualizarla y dibujarla
    bullets.push(disparo);
}

// Crea la cuadrícula centrada en la parte superior del canvas
function crearFormacionAliens() {
    aliens.length = 0;
    alienDirection = 1;

    const totalFormationWidth =
        ALIEN_COLS * ALIEN_WIDTH + (ALIEN_COLS - 1) * ALIEN_GAP_X;
    const startX = (canvas.width - totalFormationWidth) / 2;
    const startY = 60;

    // Colores de cada fila de los aliens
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

// Actualiza la marcha lateral, rebote en bordes y descenso de todo el bloque
function actualizarAliens(dt) {
    const aliveAliens = aliens.filter((alien) => alien.isAlive());
    if (aliveAliens.length === 0) {
        return;
    }

    // Acelera suavemente conforme quedan menos alienígenas vivos
    const totalAliens = ALIEN_ROWS * ALIEN_COLS;
    const speedBoost = 1 + (totalAliens - aliveAliens.length) * 0.04;
    const stepX = alienDirection * ALIEN_BASE_SPEED * speedBoost * dt;

    // Comprueba si el siguiente paso horizontal tocaría un borde lateral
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
        // Invierte la dirección y baja toda la formación un escalón
        alienDirection *= -1;
        for (let i = 0; i < aliveAliens.length; i++) {
            aliveAliens[i].y += ALIEN_DROP_Y;
        }
    } else {
        // Avanza horizontalmente toda la formación
        for (let i = 0; i < aliveAliens.length; i++) {
            aliveAliens[i].x += stepX;
        }
    }
}

// Nave del jugador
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

        // Reduce el contador de cooldown conforme pasa el tiempo
        if (fireTimer > 0) {
            fireTimer -= dt;
        }

        const disparar =
            keyPressed('space');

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
        jugador.update(dt);   // Actualiza la nave
        actualizarAliens(dt); // Actualiza la formación de aliens

        // Actualiza cada bala activa
        for (let i = 0; i < bullets.length; i++) {
            bullets[i].update(dt);
        }

        // Elimina del arreglo las balas que ya no estén vivas
        for (let i = bullets.length - 1; i >= 0; i--) {
            if (!bullets[i].isAlive()) {
                bullets.splice(i, 1);
            }
        }
    },
    render() {
        // Limpia el lienzo en cada cuadro
        context.clearRect(0, 0, canvas.width, canvas.height);

        // Dibuja la nave y las balas activas
        jugador.render();
        for (let i = 0; i < bullets.length; i++) {
            bullets[i].render();
        }

        // Dibuja los aliens vivos
        for (let i = 0; i < aliens.length; i++) {
            if (aliens[i].isAlive()) {
                aliens[i].render();
            }
        }
    }
});

loop.start();