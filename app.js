const vertexShaderSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    
    void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
    }
`;

const fragmentShaderSource = `
    precision highp float;
    
    uniform float u_time;
    uniform vec2 u_resolution;
    varying vec2 v_uv;
    
    
    float smoothstep2(float edge0, float edge1, float x) {
        float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
    }
    
    float noise(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    
    float smoothNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        
        float a = noise(i);
        float b = noise(i + vec2(1.0, 0.0));
        float c = noise(i + vec2(0.0, 1.0));
        float d = noise(i + vec2(1.0, 1.0));
        
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    
    float waves(vec2 uv) {
        float wave = 0.0;
        
        wave += sin(uv.x * 3.0 + uv.y * 2.0 + u_time * 0.5) * 0.5 + 0.5;
        wave += sin(uv.x * 5.0 - uv.y * 3.0 + u_time * 0.7) * 0.3 + 0.3;
        wave += sin(uv.x * 7.0 + uv.y * 4.0 - u_time * 0.4) * 0.2 + 0.2;
        wave += sin(uv.x * 2.0 + uv.y * 6.0 + u_time * 0.6) * 0.4 + 0.4;
        
        wave += smoothNoise(uv * 4.0 + vec2(u_time * 0.3, u_time * 0.2)) * 0.3;
        
        return wave / 2.0;
    }
    
    float radialWaves(vec2 uv) {
        vec2 center = vec2(0.5 * (u_resolution.x / u_resolution.y), 0.5);
        float dist = distance(uv, center);
        float wave = sin(dist * 8.0 - u_time * 2.0) * 0.5 + 0.5;
        wave += sin(dist * 12.0 + u_time * 1.5) * 0.3 + 0.3;
        return wave;
    }
    
    void main() {
        vec2 uv = v_uv;
        vec2 aspect = vec2(u_resolution.x / u_resolution.y, 1.0);
        uv *= aspect;
        
        float gradient = 1.0 - uv.y;
        vec3 baseColorOrange = mix(
            vec3(0.1, 0.03, 0.0),
            vec3(1.0, 0.5, 0.0),
            pow(gradient, 0.5)
        );
        vec3 baseColorPurple = mix(
            vec3(0.15, 0.05, 0.2),
            vec3(0.8, 0.3, 0.9),
            pow(gradient, 0.5)
        );
        
        
        float wavePattern = waves(uv);
        float radialPattern = radialWaves(uv);
        
        float combinedWaves = (wavePattern + radialPattern * 0.5) / 1.5;
        
        float waveBands = smoothstep2(0.2, 0.8, combinedWaves);
        waveBands = pow(waveBands, 0.7);
        
        float purpleAmount = sin(uv.x * 1.5 + uv.y * 1.2 + u_time * 0.2) * 0.5 + 0.5;
        purpleAmount = sin(purpleAmount * 3.14159) * 0.5 + 0.5;
        purpleAmount = mix(0.3, 0.7, purpleAmount);
        
        vec3 orangeDark = vec3(0.06, 0.02, 0.02);
        vec3 orangeBright = vec3(0.95, 0.55, 0.15);
        
        vec3 purpleDark = vec3(0.07, 0.02, 0.1);
        vec3 purpleBright = vec3(0.85, 0.45, 0.95);
        
        vec3 colorDark = mix(orangeDark, purpleDark, purpleAmount);
        vec3 colorBright = mix(orangeBright, purpleBright, purpleAmount);
        
        vec3 color = mix(colorDark, colorBright, waveBands);
        
        vec3 baseColor = mix(baseColorOrange, baseColorPurple, purpleAmount * 0.4);
        color = mix(color, baseColor, 0.4);
        
        float highlight = sin(uv.x * 4.0 + uv.y * 3.0 + u_time) * 0.5 + 0.5;
        highlight = pow(highlight, 2.5);
        vec3 highlightColor = mix(
            vec3(0.95, 0.65, 0.25),
            vec3(0.85, 0.55, 0.95),
            purpleAmount
        );
        color += highlightColor * highlight * 0.15;
        
        color = (color - 0.5) * 2.0 + 0.5;
        color = clamp(color, 0.0, 1.0);
        
        float distFromCenter = distance(uv, vec2(0.5 * aspect.x, 0.5));
        float vignette = 1.0 - smoothstep(0.3, 0.9, distFromCenter) * 0.4;
        color *= vignette;
        
        color = pow(color, vec3(0.7));
        
        gl_FragColor = vec4(color, 1.0);
    }
`;

class GradientLandscape {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
        
        if (!this.gl) {
            alert('WebGL not supported!');
            return;
        }
        
        this.setupCanvas();
        this.setupShaders();
        this.setupGeometry();
        this.setupUniforms();
        this.animate();
    }
    
    setupCanvas() {
        const resize = () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
            this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        };
        
        resize();
        window.addEventListener('resize', resize);
    }
    
    setupShaders() {
        const vertexShader = this.createShader(this.gl.VERTEX_SHADER, vertexShaderSource);
        const fragmentShader = this.createShader(this.gl.FRAGMENT_SHADER, fragmentShaderSource);
        
        this.program = this.createProgram(vertexShader, fragmentShader);
        this.gl.useProgram(this.program);
    }
    
    createShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        
        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('Shader compilation error:', this.gl.getShaderInfoLog(shader));
            this.gl.deleteShader(shader);
            return null;
        }
        
        return shader;
    }
    
    createProgram(vertexShader, fragmentShader) {
        const program = this.gl.createProgram();
        this.gl.attachShader(program, vertexShader);
        this.gl.attachShader(program, fragmentShader);
        this.gl.linkProgram(program);
        
        if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
            console.error('Program linking error:', this.gl.getProgramInfoLog(program));
            this.gl.deleteProgram(program);
            return null;
        }
        
        return program;
    }
    
    setupGeometry() {
        const positions = new Float32Array([
            -1, -1,
             1, -1,
            -1,  1,
            -1,  1,
             1, -1,
             1,  1,
        ]);
        
        const positionBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW);
        
        const positionLocation = this.gl.getAttribLocation(this.program, 'a_position');
        this.gl.enableVertexAttribArray(positionLocation);
        this.gl.vertexAttribPointer(positionLocation, 2, this.gl.FLOAT, false, 0, 0);
    }
    
    setupUniforms() {
        this.timeLocation = this.gl.getUniformLocation(this.program, 'u_time');
        this.resolutionLocation = this.gl.getUniformLocation(this.program, 'u_resolution');
    }
    
    animate() {
        const render = (time) => {
            const timeInSeconds = time * 0.001;
            
            this.gl.uniform1f(this.timeLocation, timeInSeconds);
            this.gl.uniform2f(this.resolutionLocation, this.canvas.width, this.canvas.height);
            
            this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
            
            requestAnimationFrame(render);
        };
        
        requestAnimationFrame(render);
    }
}

window.addEventListener('load', () => {
    new GradientLandscape();
});
