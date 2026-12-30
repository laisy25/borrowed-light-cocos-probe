import {
    _decorator,
    Color,
    Component,
    EventKeyboard,
    Graphics,
    Input,
    input,
    KeyCode,
    Label,
    Node,
    profiler,
    UITransform,
} from 'cc';
import {
    createState,
    describeColor,
    resetState,
    snapshotState,
    toggleAt,
} from './core/lightCore';
import type { LightState, MirrorState, TraceResult } from './core/lightCore';
import { PROBE_LEVEL } from './core/probeLevel';

const { ccclass } = _decorator;

const VIEW_W = 1280;
const VIEW_H = 720;
const CELL = 88;
const BOARD_CX = 0;
const BOARD_CY = -18;

const COLOR_BG = new Color(9, 15, 28, 255);
const COLOR_PANEL = new Color(17, 27, 47, 255);
const COLOR_CELL = new Color(22, 34, 58, 255);
const COLOR_CELL_EDGE = new Color(42, 62, 96, 255);
const COLOR_INK = new Color(240, 245, 255, 255);
const COLOR_MUTED = new Color(150, 166, 200, 255);
const COLOR_GOLD = new Color(255, 209, 102, 255);
const COLOR_WALL = new Color(8, 12, 22, 255);

const GROUP_COLORS: Record<string, Color> = {
    AB: new Color(255, 209, 102, 255),
    C: new Color(255, 132, 168, 255),
    DE: new Color(119, 214, 255, 255),
    F: new Color(176, 160, 255, 255),
};

function beamColor(mask: number): Color {
    return new Color(
        mask & 1 ? 255 : 0,
        mask & 2 ? 255 : 0,
        mask & 4 ? 255 : 0,
        255,
    );
}

function groupColor(id: string): Color {
    return GROUP_COLORS[id] ?? COLOR_GOLD;
}

@ccclass('GameRoot')
export class GameRoot extends Component {
    private graphics!: Graphics;
    private state!: LightState;
    private titleLabel!: Label;
    private subtitleLabel!: Label;
    private hudLabel!: Label;
    private hintLabel!: Label;
    private winLabel!: Label;
    private footerLabel!: Label;
    private groupLabels: Label[] = [];
    private mirrorNodes: Node[] = [];

    protected onLoad(): void {
        profiler.hideStats();
        this.state = createState(PROBE_LEVEL);

        const field = new Node('Field');
        field.layer = this.node.layer;
        field.addComponent(UITransform).setContentSize(VIEW_W, VIEW_H);
        this.node.addChild(field);
        this.graphics = field.addComponent(Graphics);

        this.titleLabel = this.makeLabel('Title', 0, 328, 44, COLOR_INK);
        this.subtitleLabel = this.makeLabel('Subtitle', 0, 288, 19, COLOR_MUTED);
        this.hudLabel = this.makeLabel('Hud', 0, 252, 21, COLOR_INK);
        this.hintLabel = this.makeLabel('Hint', 0, -282, 18, COLOR_MUTED);
        this.winLabel = this.makeLabel('Win', 0, -314, 26, COLOR_GOLD);
        this.footerLabel = this.makeLabel('Footer', 0, -340, 14, new Color(106, 122, 156, 255));

        this.titleLabel.string = '借光行';
        this.subtitleLabel.string = 'BORROWED LIGHT · Cocos Creator 3.8.8 投标阶段可行性探针（非最终题包）';
        this.hintLabel.string = PROBE_LEVEL.hint;
        this.footerLabel.string = '5×5 双色灯室 · 同字母棱镜联动 · 预算 6 步';
        this.winLabel.string = '';

        this.createMirrorNodes();
        this.createGroupLabels();

        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);

        (window as any).__LIGHT_PROBE__ = {
            getState: () => snapshotState(this.state),
            cellCenter: (x: number, y: number) => this.cellCenter(x, y),
            level: {
                id: PROBE_LEVEL.id,
                width: PROBE_LEVEL.width,
                height: PROBE_LEVEL.height,
                par: PROBE_LEVEL.par,
                maxMoves: PROBE_LEVEL.maxMoves,
                mirrors: PROBE_LEVEL.mirrors.map((mirror) => ({ ...mirror })),
                receivers: PROBE_LEVEL.receivers.map((receiver) => ({ ...receiver })),
                emitters: PROBE_LEVEL.emitters.map((emitter) => ({ ...emitter })),
            },
        };

        this.render();
    }

    protected onDestroy(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        delete (window as any).__LIGHT_PROBE__;
    }

    private makeLabel(
        name: string,
        x: number,
        y: number,
        fontSize: number,
        color: Color,
    ): Label {
        const node = new Node(name);
        node.layer = this.node.layer;
        node.setPosition(x, y, 0);
        node.addComponent(UITransform).setContentSize(VIEW_W, fontSize * 2);
        const label = node.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = Math.round(fontSize * 1.25);
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.cacheMode = Label.CacheMode.NONE;
        this.node.addChild(node);
        return label;
    }

    private cellCenter(x: number, y: number): { x: number; y: number } {
        return {
            x: BOARD_CX + (x - (PROBE_LEVEL.width - 1) / 2) * CELL,
            y: BOARD_CY - (y - (PROBE_LEVEL.height - 1) / 2) * CELL,
        };
    }

    private createMirrorNodes(): void {
        for (const mirror of PROBE_LEVEL.mirrors) {
            const node = new Node(`Mirror_${mirror.x}_${mirror.y}`);
            node.layer = this.node.layer;
            const pos = this.cellCenter(mirror.x, mirror.y);
            node.setPosition(pos.x, pos.y, 0);
            node.addComponent(UITransform).setContentSize(CELL, CELL);
            node.on(Node.EventType.TOUCH_END, () => this.onMirrorTouched(mirror.x, mirror.y), this);
            this.node.addChild(node);
            this.mirrorNodes.push(node);
        }
    }

    private createGroupLabels(): void {
        for (const mirror of PROBE_LEVEL.mirrors) {
            const pos = this.cellCenter(mirror.x, mirror.y);
            const node = new Node(`GroupLabel_${mirror.x}_${mirror.y}`);
            node.layer = this.node.layer;
            node.setPosition(pos.x + 28, pos.y + 28, 0);
            node.addComponent(UITransform).setContentSize(40, 24);
            const label = node.addComponent(Label);
            label.fontSize = 15;
            label.lineHeight = 18;
            label.color = groupColor(mirror.group);
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
            label.cacheMode = Label.CacheMode.NONE;
            label.string = mirror.group;
            this.node.addChild(node);
            this.groupLabels.push(label);
        }
    }

    private onMirrorTouched(x: number, y: number): void {
        if (this.state.solved) return;
        if (this.state.moves >= this.state.level.maxMoves) return;
        toggleAt(this.state, x, y);
        this.render();
    }

    private onKeyDown(event: EventKeyboard): void {
        if (event.keyCode === KeyCode.KEY_R) {
            resetState(this.state);
            this.render();
        }
    }

    private render(): void {
        const g = this.graphics;
        g.clear();
        this.drawBackdrop(g);
        this.drawBoard(g);
        this.drawBeams(g, this.state.trace);
        this.drawObjects(g);
        this.drawLabels();
    }

    private drawBackdrop(g: Graphics): void {
        g.fillColor = COLOR_BG;
        g.rect(-VIEW_W / 2, -VIEW_H / 2, VIEW_W, VIEW_H);
        g.fill();

        // Soft room bands.
        g.fillColor = new Color(13, 22, 40, 255);
        g.rect(-VIEW_W / 2, 210, VIEW_W, 150);
        g.fill();
        g.fillColor = new Color(12, 20, 34, 255);
        g.rect(-VIEW_W / 2, -VIEW_H / 2, VIEW_W, 120);
        g.fill();

        // A quiet grid of dots for depth.
        g.fillColor = new Color(90, 120, 170, 18);
        for (let row = 0; row < 9; row += 1) {
            for (let col = 0; col < 20; col += 1) {
                g.circle(-600 + col * 64, 250 - row * 62, 1.6);
                g.fill();
            }
        }
    }

    private drawBoard(g: Graphics): void {
        const width = PROBE_LEVEL.width * CELL;
        const height = PROBE_LEVEL.height * CELL;
        g.fillColor = COLOR_PANEL;
        g.roundRect(BOARD_CX - width / 2 - 18, BOARD_CY - height / 2 - 18, width + 36, height + 36, 18);
        g.fill();
        g.strokeColor = new Color(58, 82, 122, 255);
        g.lineWidth = 2;
        g.roundRect(BOARD_CX - width / 2 - 18, BOARD_CY - height / 2 - 18, width + 36, height + 36, 18);
        g.stroke();

        for (let y = 0; y < PROBE_LEVEL.height; y += 1) {
            for (let x = 0; x < PROBE_LEVEL.width; x += 1) {
                const pos = this.cellCenter(x, y);
                const wall = PROBE_LEVEL.walls.some((w) => w.x === x && w.y === y);
                const mirror = PROBE_LEVEL.mirrors.some((m) => m.x === x && m.y === y);
                const emitter = PROBE_LEVEL.emitters.some((e) => e.x === x && e.y === y);
                const receiver = PROBE_LEVEL.receivers.some((r) => r.x === x && r.y === y);
                g.fillColor = wall ? COLOR_WALL : mirror ? new Color(26, 40, 68, 255) : COLOR_CELL;
                g.roundRect(pos.x - CELL / 2 + 4, pos.y - CELL / 2 + 4, CELL - 8, CELL - 8, 10);
                g.fill();
                g.strokeColor = mirror ? new Color(80, 112, 162, 255) : COLOR_CELL_EDGE;
                g.lineWidth = mirror ? 2 : 1;
                g.roundRect(pos.x - CELL / 2 + 4, pos.y - CELL / 2 + 4, CELL - 8, CELL - 8, 10);
                g.stroke();
                if (receiver) {
                    const receiverIndex = PROBE_LEVEL.receivers.findIndex((r) => r.x === x && r.y === y);
                    const need = PROBE_LEVEL.receivers[receiverIndex].need;
                    const hit = this.state.trace.hits[receiverIndex];
                    const done = hit === need;
                    g.strokeColor = beamColor(need);
                    g.lineWidth = done ? 5 : 2;
                    g.circle(pos.x, pos.y, 20);
                    g.stroke();
                    if (done) {
                        g.fillColor = new Color(beamColor(need).r, beamColor(need).g, beamColor(need).b, 46);
                        g.circle(pos.x, pos.y, 20);
                        g.fill();
                    }
                    g.fillColor = beamColor(need);
                    g.circle(pos.x, pos.y, 5);
                    g.fill();
                }
                if (emitter) {
                    const index = PROBE_LEVEL.emitters.findIndex((e) => e.x === x && e.y === y);
                    const def = PROBE_LEVEL.emitters[index];
                    g.fillColor = new Color(beamColor(def.color).r, beamColor(def.color).g, beamColor(def.color).b, 60);
                    g.circle(pos.x, pos.y, 26);
                    g.fill();
                    g.fillColor = beamColor(def.color);
                    g.circle(pos.x, pos.y, 13);
                    g.fill();
                    const dx = [0, 1, 0, -1][def.dir] * 30;
                    const dy = [1, 0, -1, 0][def.dir] * 30;
                    g.strokeColor = beamColor(def.color);
                    g.lineWidth = 4;
                    g.moveTo(pos.x, pos.y);
                    g.lineTo(pos.x + dx, pos.y + dy);
                    g.stroke();
                }
                if (wall) {
                    g.fillColor = new Color(4, 7, 14, 255);
                    g.roundRect(pos.x - 26, pos.y - 26, 52, 52, 8);
                    g.fill();
                }
            }
        }
    }

    private drawBeams(g: Graphics, trace: TraceResult): void {
        for (const segment of trace.segments) {
            const a = this.cellCenter(segment.x1, segment.y1);
            const b = this.cellCenter(segment.x2, segment.y2);
            const color = beamColor(segment.color);
            g.strokeColor = new Color(color.r, color.g, color.b, 46);
            g.lineWidth = 11;
            g.moveTo(a.x, a.y);
            g.lineTo(b.x, b.y);
            g.stroke();
            g.strokeColor = new Color(color.r, color.g, color.b, 235);
            g.lineWidth = 3;
            g.moveTo(a.x, a.y);
            g.lineTo(b.x, b.y);
            g.stroke();
        }
    }

    private drawObjects(g: Graphics): void {
        // Mirrors (state-aware).
        for (const mirror of PROBE_LEVEL.mirrors) {
            const pos = this.cellCenter(mirror.x, mirror.y);
            const state: MirrorState = this.state.groupStates[mirror.group] ?? 0;
            const color = groupColor(mirror.group);
            const half = 25;
            g.strokeColor = new Color(color.r, color.g, color.b, 255);
            g.lineWidth = 8;
            if (state === 0) {
                // "/"
                g.moveTo(pos.x - half, pos.y - half);
                g.lineTo(pos.x + half, pos.y + half);
            } else {
                // "\"
                g.moveTo(pos.x - half, pos.y + half);
                g.lineTo(pos.x + half, pos.y - half);
            }
            g.stroke();
            g.strokeColor = new Color(255, 255, 255, 200);
            g.lineWidth = 2;
            if (state === 0) {
                g.moveTo(pos.x - half, pos.y - half);
                g.lineTo(pos.x + half, pos.y + half);
            } else {
                g.moveTo(pos.x - half, pos.y + half);
                g.lineTo(pos.x + half, pos.y - half);
            }
            g.stroke();
            g.fillColor = new Color(color.r, color.g, color.b, 38);
            g.circle(pos.x + 28, pos.y + 28, 15);
            g.fill();
        }
    }

    private drawLabels(): void {
        let hitCount = 0;
        this.state.trace.hits.forEach((mask, index) => {
            if (mask === PROBE_LEVEL.receivers[index].need) hitCount += 1;
        });
        const targets = PROBE_LEVEL.receivers
            .map((receiver) => describeColor(receiver.need))
            .join(' / ');
        this.titleLabel.string = '借光行';
        this.hudLabel.string = `步数 ${this.state.moves}/${this.state.level.maxMoves}　·　灯塔 ${hitCount}/${PROBE_LEVEL.receivers.length}　·　目标 ${targets}`;
        this.subtitleLabel.string = 'BORROWED LIGHT · Cocos Creator 3.8.8 投标阶段可行性探针（非最终题包）';
        this.hintLabel.string = this.state.solved
            ? '两条光路都已就位。按 R 可重置。'
            : PROBE_LEVEL.hint;
        this.winLabel.string = this.state.solved ? '灯室亮起 · LAMP ROOM LIT' : '';
        this.footerLabel.string = `5×5 双色灯室 · 同字母棱镜联动 · 最优 ${PROBE_LEVEL.par} 步 · 预算 ${PROBE_LEVEL.maxMoves} 步`;

        // Group labels: one per mirror, mirroring their node positions.
        for (let i = 0; i < this.groupLabels.length; i += 1) {
            const mirror = PROBE_LEVEL.mirrors[i];
            const label = this.groupLabels[i];
            label.string = mirror.group;
            label.color = groupColor(mirror.group);
        }
    }
}
