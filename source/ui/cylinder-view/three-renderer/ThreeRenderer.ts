import {core_} from "../../../core/module.ts";
import * as THREE from "three";
interface ThreeRendererController {
	readonly dispose: () => void;
	readonly resize: () => void;
	readonly update: (
		quads: readonly core_.types_.Quad[],
		camera: core_.types_.CameraState,
	) => void;
}
function buildGeometryForMesh(
	quads: readonly core_.types_.Quad[],
): THREE.BufferGeometry {
	const positions = new Float32Array(quads.length * 4 * 3);
	const colors = new Float32Array(quads.length * 4 * 3);
	const indices = new Uint32Array(quads.length * 6);
	for (let quadIndex = 0; quadIndex < quads.length; quadIndex = quadIndex + 1) {
		const quad = quads[quadIndex];
		if (quad === undefined) {
			continue;
		}
		for (let cornerIndex = 0; cornerIndex < 4; cornerIndex = cornerIndex + 1) {
			const vertexIndex = quadIndex * 4 + cornerIndex;
			positions[vertexIndex * 3 + 0] = quad.corners[cornerIndex * 3 + 0] ?? 0;
			positions[vertexIndex * 3 + 1] = quad.corners[cornerIndex * 3 + 1] ?? 0;
			positions[vertexIndex * 3 + 2] = quad.corners[cornerIndex * 3 + 2] ?? 0;
			colors[vertexIndex * 3 + 0] = quad.color[0];
			colors[vertexIndex * 3 + 1] = quad.color[1];
			colors[vertexIndex * 3 + 2] = quad.color[2];
		}
		const baseIndex = quadIndex * 4;
		const indexOffset = quadIndex * 6;
		indices[indexOffset + 0] = baseIndex + 0;
		indices[indexOffset + 1] = baseIndex + 1;
		indices[indexOffset + 2] = baseIndex + 2;
		indices[indexOffset + 3] = baseIndex + 0;
		indices[indexOffset + 4] = baseIndex + 2;
		indices[indexOffset + 5] = baseIndex + 3;
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(`position`, new THREE.BufferAttribute(positions, 3));
	geometry.setAttribute(`color`, new THREE.BufferAttribute(colors, 3));
	geometry.setIndex(new THREE.BufferAttribute(indices, 1));
	return geometry;
}
function createThreeRenderer(
	canvas: HTMLCanvasElement,
	getSize: () => {readonly height: number; readonly width: number},
): ThreeRendererController {
	THREE.ColorManagement.enabled = false;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x1b1b22);
	const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
	const renderer = new THREE.WebGLRenderer({antialias: true, canvas: canvas});
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	const group = new THREE.Group();
	scene.add(group);
	let solidMesh: null | THREE.Mesh = null;
	let shellMesh: null | THREE.Mesh = null;
	function replaceMesh(
		mesh: null | THREE.Mesh,
		quads: readonly core_.types_.Quad[],
		alpha: number,
		transparent: boolean,
	): null | THREE.Mesh {
		if (mesh !== null) {
			group.remove(mesh);
			mesh.geometry.dispose();
			const oldMaterial = mesh.material;
			if (Array.isArray(oldMaterial)) {
				for (const item of oldMaterial) {
					item.dispose();
				}
			} else {
				oldMaterial.dispose();
			}
		}
		if (quads.length === 0) {
			return null;
		}
		const geometry = buildGeometryForMesh(quads);
		const material = new THREE.MeshBasicMaterial({
			opacity: alpha,
			side: THREE.DoubleSide,
			transparent: transparent,
			vertexColors: true,
		});
		const newMesh = new THREE.Mesh(geometry, material);
		group.add(newMesh);
		return newMesh;
	}
	function syncCamera(cameraState: core_.types_.CameraState): void {
		const distance = core_.rendering_.zoomToDistance(cameraState.zoom);
		const eye = core_.rendering_.computeEye(
			distance,
			cameraState.yaw,
			cameraState.pitch,
		);
		camera.position.set(eye[0], eye[1], eye[2]);
		camera.lookAt(0, 0, 0);
	}
	function resize(): void {
		const size = getSize();
		const width = Math.max(1, size.width);
		const height = Math.max(1, size.height);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	}
	function update(
		quads: readonly core_.types_.Quad[],
		cameraState: core_.types_.CameraState,
	): void {
		const solidQuads: core_.types_.Quad[] = [];
		const shellQuads: core_.types_.Quad[] = [];
		for (const quad of quads) {
			if (quad.alpha >= 1) {
				solidQuads.push(quad);
			} else {
				shellQuads.push(quad);
			}
		}
		solidMesh = replaceMesh(solidMesh, solidQuads, 1, false);
		shellMesh = replaceMesh(shellMesh, shellQuads, 0.16, true);
		syncCamera(cameraState);
		renderer.render(scene, camera);
	}
	function dispose(): void {
		if (solidMesh !== null) {
			solidMesh.geometry.dispose();
			const material = solidMesh.material;
			if (Array.isArray(material)) {
				for (const item of material) {
					item.dispose();
				}
			} else {
				material.dispose();
			}
		}
		if (shellMesh !== null) {
			shellMesh.geometry.dispose();
			const material = shellMesh.material;
			if (Array.isArray(material)) {
				for (const item of material) {
					item.dispose();
				}
			} else {
				material.dispose();
			}
		}
		renderer.dispose();
	}
	resize();
	return {dispose: dispose, resize: resize, update: update};
}
export {createThreeRenderer};
export type {ThreeRendererController};
