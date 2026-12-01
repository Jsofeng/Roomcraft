'use client';

import React, { useMemo, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { LightingPreset, RoomItem } from '@/types/room';

interface FurnitureMeshProps {
  item: RoomItem;
  isSelected: boolean;
  hasError: boolean;
  hasWarning: boolean;
  lighting: LightingPreset;
  onHoverItem: (item: RoomItem | null) => void;
  onStartDrag: (id: string, e: ThreeEvent<PointerEvent>) => void;
}

export function FurnitureMesh({
  item,
  isSelected,
  hasError,
  hasWarning,
  lighting,
  onHoverItem,
  onStartDrag,
}: FurnitureMeshProps) {
  const [hovered, setHovered] = useState(false);

  const w = item.widthFt;
  const d = item.depthFt;
  const h = item.heightFt;
  const isNight = lighting === 'night';
  const isGolden = lighting === 'golden';
  const posY =
    item.mountMode === 'wall'
      ? item.mountHeightFt ?? (item.type === 'shelf' ? 5.2 : 4.2)
      : 0;

  const outlineColor = useMemo(() => {
    if (hasError) return '#ef4444';
    if (hasWarning) return '#f59e0b';
    if (isSelected) return '#0284c7';
    if (hovered) return '#38bdf8';
    return item.source === 'new-purchase' ? '#10b981' : null;
  }, [hasError, hasWarning, isSelected, hovered, item.source]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onStartDrag(item.id, e);
  };

  const renderBody = () => {
    switch (item.type) {
      case 'tv': {
        const isWall = item.mountMode === 'wall';
        const screenY = isWall ? 0 : h * 0.55;
        const screenH = isWall ? h : h * 0.78;
        const screenColor = isNight ? '#1d4ed8' : '#1e293b';
        const screenEmissive = isNight ? '#3b82f6' : '#0f172a';
        const screenIntensity = isNight ? 1.15 : 0.25;
        return (
          <group>
            {/* Outer Bezel */}
            <mesh position={[0, screenY, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, screenH, Math.max(0.14, d)]} />
              <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.6} />
            </mesh>
            {/* Glowing Display */}
            <mesh position={[0, screenY, Math.max(0.14, d) / 2 + 0.01]}>
              <planeGeometry args={[w * 0.95, screenH * 0.9]} />
              <meshStandardMaterial
                color={screenColor}
                emissive={screenEmissive}
                emissiveIntensity={screenIntensity}
                roughness={0.2}
              />
            </mesh>
            {isWall ? (
              <mesh position={[0, 0, -Math.max(0.14, d) / 2 - 0.04]} castShadow>
                <boxGeometry args={[w * 0.35, screenH * 0.35, 0.08]} />
                <meshStandardMaterial color="#27272a" metalness={0.8} roughness={0.3} />
              </mesh>
            ) : (
              <>
                <mesh position={[0, h * 0.14, 0]} castShadow>
                  <boxGeometry args={[w * 0.12, h * 0.28, d * 0.6]} />
                  <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
                </mesh>
                <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
                  <boxGeometry args={[w * 0.48, 0.08, Math.max(0.7, d * 1.8)]} />
                  <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
                </mesh>
              </>
            )}
          </group>
        );
      }

      case 'sofa': {
        const baseColor = item.color || '#64748b';
        const legH = 0.28;
        const seatH = h * 0.36;
        const armW = Math.min(0.65, w * 0.12);
        const backD = Math.min(0.75, d * 0.26);
        return (
          <group>
            {/* Base */}
            <mesh position={[0, legH + seatH * 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, seatH * 0.9, d]} />
              <meshStandardMaterial color={baseColor} roughness={0.85} />
            </mesh>
            {/* Backrest */}
            <mesh
              position={[0, legH + seatH * 0.5 + h * 0.34, -d / 2 + backD / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[w, h * 0.68, backD]} />
              <meshStandardMaterial color={baseColor} roughness={0.85} />
            </mesh>
            {/* Left & Right Arms */}
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * (w / 2 - armW / 2), legH + h * 0.34, 0]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[armW, h * 0.56, d]} />
                <meshStandardMaterial color={baseColor} roughness={0.85} />
              </mesh>
            ))}
            {/* Cushions */}
            {[-1, 0, 1].map((idx) => (
              <mesh
                key={idx}
                position={[idx * ((w - armW * 2) / 3), legH + seatH + 0.08, 0.12]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[(w - armW * 2) / 3 - 0.06, 0.24, d - backD - 0.14]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'desk': {
        const topColor = item.color || '#c29b6c';
        const topY = h - 0.1;
        return (
          <group>
            {/* Tabletop */}
            <mesh position={[0, topY, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.18, d]} />
              <meshStandardMaterial color={topColor} roughness={0.65} />
            </mesh>
            {/* Legs */}
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh
                  key={`${sx}-${sz}`}
                  position={[sx * (w / 2 - 0.16), (h - 0.18) / 2, sz * (d / 2 - 0.16)]}
                  castShadow
                >
                  <boxGeometry args={[0.14, h - 0.18, 0.14]} />
                  <meshStandardMaterial color="#27272a" metalness={0.5} roughness={0.4} />
                </mesh>
              ))
            )}
            {/* Studio Monitor */}
            <mesh position={[0, topY + 0.85, -d * 0.24]} castShadow>
              <boxGeometry args={[Math.min(2.4, w * 0.45), 1.15, 0.1]} />
              <meshStandardMaterial
                color="#0f172a"
                emissive={isNight ? '#38bdf8' : '#1e293b'}
                emissiveIntensity={isNight ? 0.9 : 0.2}
              />
            </mesh>
            <mesh position={[0, topY + 0.22, -d * 0.26]}>
              <boxGeometry args={[0.18, 0.35, 0.12]} />
              <meshStandardMaterial color="#334155" metalness={0.6} />
            </mesh>
          </group>
        );
      }

      case 'bed': {
        const frameColor = '#8d735b';
        const sheetColor = item.color || '#e2e8f0';
        return (
          <group>
            {/* Headboard */}
            <mesh position={[0, h * 0.5, -d / 2 + 0.14]} castShadow receiveShadow>
              <boxGeometry args={[w, h, 0.28]} />
              <meshStandardMaterial color={frameColor} roughness={0.75} />
            </mesh>
            {/* Frame */}
            <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.7, d]} />
              <meshStandardMaterial color={frameColor} roughness={0.75} />
            </mesh>
            {/* Mattress & Duvet */}
            <mesh position={[0, 1.05, 0.08]} castShadow receiveShadow>
              <boxGeometry args={[w - 0.2, 0.65, d - 0.35]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.12, d * 0.14]} castShadow receiveShadow>
              <boxGeometry args={[w - 0.14, 0.56, d * 0.62]} />
              <meshStandardMaterial color={sheetColor} roughness={0.9} />
            </mesh>
            {/* Pillows */}
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * (w * 0.22), 1.48, -d * 0.34]}
                castShadow
              >
                <boxGeometry args={[w * 0.34, 0.24, 1.05]} />
                <meshStandardMaterial color="#ffffff" roughness={0.85} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'bookshelf': {
        const wood = item.color || '#a98467';
        const shelves = 4;
        return (
          <group>
            {/* Back & Sides */}
            <mesh position={[0, h / 2, -d / 2 + 0.05]} castShadow receiveShadow>
              <boxGeometry args={[w, h, 0.1]} />
              <meshStandardMaterial color={wood} roughness={0.8} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * (w / 2 - 0.06), h / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.12, h, d]} />
                <meshStandardMaterial color={wood} roughness={0.8} />
              </mesh>
            ))}
            {Array.from({ length: shelves + 1 }).map((_, idx) => {
              const y = (idx / shelves) * (h - 0.12) + 0.06;
              return (
                <group key={idx}>
                  <mesh position={[0, y, 0]} castShadow receiveShadow>
                    <boxGeometry args={[w, 0.1, d]} />
                    <meshStandardMaterial color={wood} roughness={0.75} />
                  </mesh>
                  {idx < shelves && (
                    <mesh position={[-w * 0.15 + (idx % 2) * 0.3, y + 0.42, 0.04]} castShadow>
                      <boxGeometry args={[w * 0.42, 0.68, d * 0.62]} />
                      <meshStandardMaterial
                        color={['#64748b', '#94a3b8', '#475569', '#0f766e'][idx % 4]}
                        roughness={0.7}
                      />
                    </mesh>
                  )}
                </group>
              );
            })}
          </group>
        );
      }

      case 'plant': {
        return (
          <group>
            <mesh position={[0, h * 0.18, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.36, w * 0.26, h * 0.36, 16]} />
              <meshStandardMaterial color="#e7e5e4" roughness={0.8} />
            </mesh>
            <mesh position={[0, h * 0.42, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.09, h * 0.35, 8]} />
              <meshStandardMaterial color="#6b4f35" roughness={0.9} />
            </mesh>
            <mesh position={[0, h * 0.68, 0]} castShadow>
              <dodecahedronGeometry args={[w * 0.46, 1]} />
              <meshStandardMaterial color="#3f7d58" roughness={0.85} />
            </mesh>
            <mesh position={[w * 0.18, h * 0.8, d * 0.12]} castShadow>
              <dodecahedronGeometry args={[w * 0.32, 1]} />
              <meshStandardMaterial color="#4e9468" roughness={0.85} />
            </mesh>
          </group>
        );
      }

      case 'rug': {
        return (
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <boxGeometry args={[w, 0.05, d]} />
            <meshStandardMaterial color={item.color || '#e2dcd0'} roughness={0.95} />
          </mesh>
        );
      }

      case 'lamp': {
        const lampOn = isNight || isGolden;
        return (
          <group>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[w * 0.38, w * 0.42, 0.12, 16]} />
              <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, h * 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, h * 0.82, 8]} />
              <meshStandardMaterial color="#b4945a" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0, h * 0.86, 0]} castShadow>
              <cylinderGeometry args={[w * 0.3, w * 0.48, h * 0.22, 16]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive={lampOn ? '#fbbf24' : '#000000'}
                emissiveIntensity={lampOn ? 1.2 : 0}
                roughness={0.6}
              />
            </mesh>
            {lampOn && (
              <pointLight
                position={[0, h * 0.78, 0]}
                color="#ffd28a"
                intensity={isNight ? 8 : 3.5}
                distance={10}
              />
            )}
          </group>
        );
      }

      case 'chair': {
        const cColor = item.color || '#475569';
        return (
          <group>
            <mesh position={[0, h * 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.85, 0.22, d * 0.85]} />
              <meshStandardMaterial color={cColor} roughness={0.8} />
            </mesh>
            <mesh position={[0, h * 0.74, -d * 0.34]} castShadow>
              <boxGeometry args={[w * 0.8, h * 0.48, 0.18]} />
              <meshStandardMaterial color={cColor} roughness={0.8} />
            </mesh>
            <mesh position={[0, h * 0.22, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, h * 0.44, 8]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[w * 0.42, w * 0.42, 0.08, 12]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} />
            </mesh>
          </group>
        );
      }

      case 'table': {
        const tColor = item.color || '#a47e53';
        return (
          <group>
            <mesh position={[0, h - 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.18, d]} />
              <meshStandardMaterial color={tColor} roughness={0.65} />
            </mesh>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh
                  key={`${sx}-${sz}`}
                  position={[sx * (w / 2 - 0.16), (h - 0.18) / 2, sz * (d / 2 - 0.16)]}
                  castShadow
                >
                  <boxGeometry args={[0.14, h - 0.18, 0.14]} />
                  <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                </mesh>
              ))
            )}
          </group>
        );
      }

      case 'shelf': {
        return (
          <group>
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, Math.max(0.18, h * 0.25), d]} />
              <meshStandardMaterial color={item.color || '#b08968'} roughness={0.65} />
            </mesh>
            <mesh position={[-w * 0.25, Math.max(0.18, h * 0.25) / 2 + 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.15, 0.4, 12]} />
              <meshStandardMaterial color="#64748b" roughness={0.5} />
            </mesh>
          </group>
        );
      }

      default: {
        return (
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={item.color || '#94a3b8'} roughness={0.65} />
          </mesh>
        );
      }
    }
  };

  const footprintY = item.mountMode === 'wall' ? -h / 2 - 0.05 : 0.04;

  return (
    <group
      position={[item.x, posY, item.z]}
      rotation={[0, item.rotation, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHoverItem(item);
        document.body.style.cursor = 'grab';
      }}
      onPointerOut={() => {
        setHovered(false);
        onHoverItem(null);
        document.body.style.cursor = 'auto';
      }}
    >
      {renderBody()}

      {/* Selection / Warning / New-Purchase Footprint Ring */}
      {outlineColor && (
        <mesh position={[0, footprintY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.56, Math.max(w, d) * 0.62, 4]} />
          <meshBasicMaterial color={outlineColor} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
