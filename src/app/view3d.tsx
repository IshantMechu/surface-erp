import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Image,
  Platform,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as THREE from 'three';
import { APP_VERSION } from '../constants/version';

const renderLoft = require('../../assets/images/render_1_loft.jpg');
const panoLoft = require('../../assets/images/pano_1_loft.jpg');

const renderStudio = require('../../assets/images/render_2_studio.jpg');
const panoStudio = require('../../assets/images/pano_2_studio.jpg');

const renderLiving = require('../../assets/images/render_3_living.jpg');
const panoLiving = require('../../assets/images/pano_3_living.jpg');

const renderBath = require('../../assets/images/render_4_bath.jpg');
const panoBath = require('../../assets/images/pano_4_bath.jpg');

interface ShowroomScene {
  id: string;
  name: string;
  category: string;
  description: string;
  previewImage: any;
  panoramaImage: any;
}

const SHOWROOM_SCENES: ShowroomScene[] = [
  {
    id: 'wood_brick_loft',
    name: 'Wood & Brick Loft',
    category: 'Wood Floor',
    description:
      'Double-height loft interior featuring warm timber flooring, rustic brick feature wall, and dark granite staircase accents.',
    previewImage: renderLoft,
    panoramaImage: panoLoft,
  },
  {
    id: 'executive_parquet_lounge',
    name: 'Executive Parquet Lounge',
    category: 'Marble & Wood',
    description:
      'Contemporary lounge and studio space combining dark parquet flooring, fluted wood paneling, and marble wall panels.',
    previewImage: renderStudio,
    panoramaImage: panoStudio,
  },
  {
    id: 'herringbone_marble_living',
    name: 'Herringbone Marble Living',
    category: 'Marble & Parquet',
    description:
      'Luxury media living room with herringbone wood flooring, dark veined marble feature walls, and stone console.',
    previewImage: renderLiving,
    panoramaImage: panoLiving,
  },
  {
    id: 'grey_marble_bathroom',
    name: 'Grey Marble Bathroom',
    category: 'Wall & Floor Tiles',
    description:
      'Full 360° modern bathroom showcasing large-format grey veined marble wall tiles with dark epoxy grout joints.',
    previewImage: renderBath,
    panoramaImage: panoBath,
  },
];

// ─── Web 360 Panorama Component ─────────────────────────────────────────────

interface Web360ViewerProps {
  imageUrl: string;
  autoRotate: boolean;
  resetSignal: number;
}

function Web360Viewer({ imageUrl, autoRotate, resetSignal }: Web360ViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const autoRotateRef = useRef(autoRotate);
  const resetCallbackRef = useRef<(() => void) | null>(null);
  const [loadingTexture, setLoadingTexture] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    if (resetSignal > 0 && resetCallbackRef.current) {
      resetCallbackRef.current();
    }
  }, [resetSignal]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const container = containerRef.current;
    if (!container) return;

    let isActive = true;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let mesh: THREE.Mesh | null = null;
    let geometry: THREE.SphereGeometry | null = null;
    let material: THREE.MeshBasicMaterial | null = null;
    let loadedTexture: THREE.Texture | null = null;
    let animationFrameId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let initTimerId: ReturnType<typeof setTimeout> | null = null;

    // Camera spherical orientation
    let longitude = 0;
    let latitude = 0;
    let targetLongitude = 0;
    let targetLatitude = 0;
    let fov = 75;
    const damping = 0.14;
    const dragSensitivity = 0.22;

    // Mouse / Pointer state
    let isDraggingMouse = false;
    let startX = 0;
    let startY = 0;
    let startLon = 0;
    let startLat = 0;

    // Touch / Pinch state
    let isTouching = false;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartLon = 0;
    let touchStartLat = 0;
    let pinchStartDist = 0;
    let pinchStartFov = 75;

    setLoadingTexture(true);
    setLoadError(null);

    const getTouchDistance = (t1: Touch, t2: Touch) => {
      const dx = t1.clientX - t2.clientX;
      const dy = t1.clientY - t2.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const initViewer = () => {
      if (!isActive || !container) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight - 100;
      if (width <= 0 || height <= 0) {
        initTimerId = setTimeout(initViewer, 60);
        return;
      }

      try {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 1200);
        const lookTarget = new THREE.Vector3(0, 0, 0);

        geometry = new THREE.SphereGeometry(500, 64, 48);
        // Flip sphere inside-out so equirectangular texture maps naturally on the interior
        geometry.scale(-1, 1, 1);

        material = new THREE.MeshBasicMaterial({ color: 0x1a202c });
        mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const canvas = renderer.domElement;
        canvas.style.display = 'block';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.touchAction = 'none';
        canvas.style.userSelect = 'none';
        (canvas.style as any).webkitUserSelect = 'none';
        canvas.style.cursor = 'grab';

        container.innerHTML = '';
        container.appendChild(canvas);

        resetCallbackRef.current = () => {
          targetLongitude = 0;
          targetLatitude = 0;
          fov = 75;
          if (camera) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
          }
        };

        // Load equirectangular texture
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(
          imageUrl,
          (texture) => {
            if (!isActive || !material) {
              texture.dispose();
              return;
            }
            loadedTexture = texture;
            texture.generateMipmaps = true;
            texture.minFilter = THREE.LinearMipmapLinearFilter;
            texture.magFilter = THREE.LinearFilter;
            if (renderer?.capabilities) {
              texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            }
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.ClampToEdgeWrapping;
            material.map = texture;
            material.color.setHex(0xffffff);
            material.needsUpdate = true;
            setLoadingTexture(false);
          },
          undefined,
          (err) => {
            console.error('Failed to load 360° panorama texture:', err);
            if (isActive) {
              setLoadingTexture(false);
              setLoadError('Could not load this panoramic image. Try another image or refresh.');
            }
          }
        );

        // Mouse drag handlers
        const onMouseDown = (e: MouseEvent) => {
          if (e.button !== 0) return;
          isDraggingMouse = true;
          startX = e.clientX;
          startY = e.clientY;
          startLon = targetLongitude;
          startLat = targetLatitude;
          canvas.style.cursor = 'grabbing';
        };

        const onMouseMove = (e: MouseEvent) => {
          if (!isDraggingMouse) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          targetLongitude = startLon - dx * dragSensitivity;
          targetLatitude = Math.max(-85, Math.min(85, startLat + dy * dragSensitivity));
        };

        const onMouseUp = () => {
          if (!isDraggingMouse) return;
          isDraggingMouse = false;
          canvas.style.cursor = 'grab';
        };

        // Wheel zoom
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          if (!camera) return;
          fov = Math.max(35, Math.min(105, fov + e.deltaY * 0.045));
          camera.fov = fov;
          camera.updateProjectionMatrix();
        };

        // Touch swipe + pinch-zoom handlers (prevents browser scroll hijacking)
        const onTouchStart = (e: TouchEvent) => {
          if (e.cancelable) e.preventDefault();
          if (e.touches.length === 1) {
            isTouching = true;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchStartLon = targetLongitude;
            touchStartLat = targetLatitude;
          } else if (e.touches.length === 2) {
            isTouching = false;
            pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]);
            pinchStartFov = fov;
          }
        };

        const onTouchMove = (e: TouchEvent) => {
          if (e.cancelable) e.preventDefault();
          if (e.touches.length === 1 && isTouching) {
            const dx = e.touches[0].clientX - touchStartX;
            const dy = e.touches[0].clientY - touchStartY;
            targetLongitude = touchStartLon - dx * (dragSensitivity * 1.15);
            targetLatitude = Math.max(-85, Math.min(85, touchStartLat + dy * (dragSensitivity * 1.15)));
          } else if (e.touches.length === 2 && pinchStartDist > 0 && camera) {
            const currentDist = getTouchDistance(e.touches[0], e.touches[1]);
            const scale = pinchStartDist / Math.max(1, currentDist);
            fov = Math.max(35, Math.min(105, pinchStartFov * scale));
            camera.fov = fov;
            camera.updateProjectionMatrix();
          }
        };

        const onTouchEnd = (e: TouchEvent) => {
          if (e.touches.length === 1) {
            isTouching = true;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchStartLon = targetLongitude;
            touchStartLat = targetLatitude;
          } else if (e.touches.length === 0) {
            isTouching = false;
            pinchStartDist = 0;
          }
        };

        canvas.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        canvas.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('touchstart', onTouchStart, { passive: false });
        canvas.addEventListener('touchmove', onTouchMove, { passive: false });
        canvas.addEventListener('touchend', onTouchEnd, { passive: false });
        canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

        // Resize handling
        resizeObserver = new ResizeObserver(() => {
          if (!container || !renderer || !camera) return;
          const w = container.clientWidth;
          const h = container.clientHeight;
          if (w <= 0 || h <= 0) return;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        resizeObserver.observe(container);

        const animate = () => {
          if (!isActive || !renderer || !scene || !camera) return;
          animationFrameId = requestAnimationFrame(animate);

          if (autoRotateRef.current && !isDraggingMouse && !isTouching) {
            targetLongitude += 0.06;
          }

          longitude += (targetLongitude - longitude) * damping;
          latitude += (targetLatitude - latitude) * damping;
          latitude = Math.max(-85, Math.min(85, latitude));

          const phi = THREE.MathUtils.degToRad(90 - latitude);
          const theta = THREE.MathUtils.degToRad(longitude);

          lookTarget.x = 500 * Math.sin(phi) * Math.cos(theta);
          lookTarget.y = 500 * Math.cos(phi);
          lookTarget.z = 500 * Math.sin(phi) * Math.sin(theta);

          camera.lookAt(lookTarget);
          renderer.render(scene, camera);
        };

        animate();

        return () => {
          canvas.removeEventListener('mousedown', onMouseDown);
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mouseup', onMouseUp);
          canvas.removeEventListener('wheel', onWheel);
          canvas.removeEventListener('touchstart', onTouchStart);
          canvas.removeEventListener('touchmove', onTouchMove);
          canvas.removeEventListener('touchend', onTouchEnd);
          canvas.removeEventListener('touchcancel', onTouchEnd);
        };
      } catch (err) {
        console.error('WebGL initialization failed:', err);
        setLoadingTexture(false);
        setLoadError('WebGL 3D rendering is unavailable on this browser.');
        return undefined;
      }
    };

    let cleanupListeners: (() => void) | undefined;
    initTimerId = setTimeout(() => {
      cleanupListeners = initViewer();
    }, 30);

    return () => {
      isActive = false;
      resetCallbackRef.current = null;
      if (initTimerId) clearTimeout(initTimerId);
      if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
      if (resizeObserver) resizeObserver.disconnect();
      if (cleanupListeners) cleanupListeners();
      if (loadedTexture) loadedTexture.dispose();
      if (geometry) geometry.dispose();
      if (material) material.dispose();
      if (renderer) {
        renderer.dispose();
      }
    };
  }, [imageUrl]);

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeFallback}>
        <Ionicons name="desktop-outline" size={48} color="#D32F2F" style={{ marginBottom: 12 }} />
        <Text style={styles.nativeFallbackText}>
          360° Interactive view is optimized for our Web application. Please open Surface ERP in a browser for the full interactive 360° experience.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.webCanvasWrapper}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: '#0B0F19',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      />
      {loadingTexture && !loadError && (
        <View style={styles.viewerOverlayStatus} pointerEvents="none">
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.viewerStatusText}>Loading 360° Panorama...</Text>
        </View>
      )}
      {loadError && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={40} color="#FF5B80" />
          <Text style={styles.errorText}>{loadError}</Text>
        </View>
      )}
    </View>
  );
}

// ─── Main Screen Component ───────────────────────────────────────────────────

export default function View3DScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [profileName, setProfileName] = useState<string>('');
  const [selectedScene, setSelectedScene] = useState<ShowroomScene | null>(null);
  const [modalType, setModalType] = useState<'render' | '360' | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [customPanoramas, setCustomPanoramas] = useState<ShowroomScene[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      const name = await AsyncStorage.getItem('@active_profile_name');
      const id = await AsyncStorage.getItem('@active_profile_id');
      setProfileName(name || id || 'Guest');
    };
    loadProfile();
  }, []);

  const allScenes = [...customPanoramas, ...SHOWROOM_SCENES];

  const handleOpenRender = (sceneItem: ShowroomScene) => {
    setSelectedScene(sceneItem);
    setModalType('render');
  };

  const handleOpen360 = (sceneItem: ShowroomScene) => {
    setSelectedScene(sceneItem);
    setModalType('360');
  };

  const handleCustomPanoramaUpload = (event: any) => {
    const files: FileList | undefined = event?.target?.files;
    if (!files || files.length === 0) return;

    const added: ShowroomScene[] = [];
    Array.from(files).forEach((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      added.push({
        id: `custom_${Date.now()}_${idx}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        category: 'Granite',
        description: 'Custom 360° panorama uploaded from your device for instant interactive preview.',
        previewImage: objectUrl,
        panoramaImage: objectUrl,
      });
    });

    if (added.length > 0) {
      setCustomPanoramas((prev) => [...added, ...prev]);
      setSelectedScene(added[0]);
      setModalType('360');
    }
    event.target.value = '';
  };

  const getResolvedUri = (assetSource: any): string => {
    if (!assetSource) return '';

    let source = assetSource;
    if (source && typeof source === 'object' && 'default' in source) {
      source = source.default;
    }

    let uri = '';
    if (typeof source === 'string') {
      uri = source;
    } else if (source && typeof source === 'object' && typeof source.uri === 'string') {
      uri = source.uri;
    } else if (typeof (Image as any).resolveAssetSource === 'function') {
      const resolved = (Image as any).resolveAssetSource(source);
      if (resolved && typeof resolved.uri === 'string') {
        uri = resolved.uri;
      }
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && uri.startsWith('/')) {
      uri = window.location.origin + uri;
    }

    return uri;
  };

  return (
    <SafeAreaView style={[styles.safeArea, isDark ? darkStyles.safeArea : lightStyles.safeArea]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header Panel */}
      <View style={[styles.headerContainer, isDark ? darkStyles.borderBottom : lightStyles.borderBottom]}>
        <View>
          <Text style={[styles.headerTitle, isDark ? darkStyles.textPrimary : lightStyles.textPrimary]}>
            360° Surface Viewer
          </Text>
          <Text style={{ fontSize: 11, color: '#D32F2F', fontWeight: '600' }}>Surface ERP</Text>
        </View>
        {profileName ? (
          <View style={styles.profileChip}>
            <Ionicons name="person-circle-outline" size={14} color="#D32F2F" />
            <Text style={styles.profileChipText}>{profileName}</Text>
          </View>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <Text style={[styles.introText, isDark ? darkStyles.textSecondary : lightStyles.textSecondary]}>
          Explore full 360° panoramic room views. Swipe with your finger (or drag with mouse) to look around, and pinch or scroll to zoom.
        </Text>

        {/* Quick Web Upload Card for Testing User Panoramas */}
        {Platform.OS === 'web' && (
          <View style={[styles.uploadCard, isDark ? darkStyles.card : lightStyles.card]}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[styles.uploadTitle, isDark ? darkStyles.textPrimary : lightStyles.textPrimary]}>
                Test Your 360° Panorama
              </Text>
              <Text style={[styles.uploadSub, isDark ? darkStyles.textSecondary : lightStyles.textSecondary]}>
                Load 1–3 panoramic photos directly from your device to preview them in 360°.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={() => fileInputRef.current?.click()}
              activeOpacity={0.85}
            >
              <Ionicons name="images-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.uploadBtnText}>Load Photo</Text>
            </TouchableOpacity>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleCustomPanoramaUpload}
            />
          </View>
        )}

        {allScenes.map((sceneItem) => (
          <View key={sceneItem.id} style={[styles.tileCard, isDark ? darkStyles.card : lightStyles.card]}>
            <View style={styles.tagRow}>
              <View style={[styles.tag, { backgroundColor: 'rgba(211, 47, 47, 0.1)' }]}>
                <Text style={styles.tagText}>{sceneItem.category}</Text>
              </View>
              <Text style={[styles.tileTitle, isDark ? darkStyles.textPrimary : lightStyles.textPrimary]} numberOfLines={1}>
                {sceneItem.name}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.imageContainer}
              onPress={() => handleOpen360(sceneItem)}
              activeOpacity={0.9}
            >
              <Image
                source={
                  typeof sceneItem.previewImage === 'string'
                    ? { uri: sceneItem.previewImage }
                    : sceneItem.previewImage
                }
                style={styles.renderImage}
                resizeMode="cover"
              />

              <View style={styles.floating360Btn}>
                <Ionicons name="move-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.floating360Text}>Open 360° View</Text>
              </View>
            </TouchableOpacity>

            <Text style={[styles.description, isDark ? darkStyles.textSecondary : lightStyles.textSecondary]}>
              {sceneItem.description}
            </Text>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.btnOutline, { borderColor: isDark ? '#2D3748' : '#E2E8F0' }]}
                onPress={() => handleOpenRender(sceneItem)}
              >
                <Ionicons
                  name="eye-outline"
                  size={18}
                  color={isDark ? '#E2E8F0' : '#4A5568'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.btnOutlineText, isDark ? darkStyles.textPrimary : lightStyles.textPrimary]}>
                  Preview Flat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.btnPrimary} onPress={() => handleOpen360(sceneItem)}>
                <Ionicons name="compass-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.btnPrimaryText}>Start 360° View</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <Text style={{ textAlign: 'center', color: isDark ? '#A0AEC0' : '#718096', fontSize: 11, paddingVertical: 20 }}>
          {APP_VERSION}
        </Text>
      </ScrollView>

      {/* Immersive Fullscreen Preview Image Overlay */}
      {modalType === 'render' && selectedScene && (
        <View style={styles.fullscreenImageContainer}>
          <Image
            source={
              typeof selectedScene.previewImage === 'string'
                ? { uri: selectedScene.previewImage }
                : selectedScene.previewImage
            }
            style={styles.fullscreenImage}
            resizeMode="contain"
          />

          <TouchableOpacity
            style={styles.floatingCloseBtn}
            onPress={() => setModalType(null)}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Fullscreen Interactive 360° Panorama Overlay */}
      {modalType === '360' && selectedScene && (
        <View style={[styles.vrViewerContainer, { backgroundColor: isDark ? '#0B0F19' : '#F7FAFC' }]}>
          <View style={[styles.modalHeader, { borderBottomColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <TouchableOpacity
              style={[
                styles.closeModalBtn,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
              ]}
              onPress={() => setModalType(null)}
            >
              <Ionicons name="close" size={22} color={isDark ? '#FFFFFF' : '#1A202C'} />
            </TouchableOpacity>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#1A202C' }]} numberOfLines={1}>
                360° View: {selectedScene.name}
              </Text>
              <Text style={[styles.modalSubtitle, { color: isDark ? '#A0AEC0' : '#718096' }]}>
                Slide with finger or drag mouse • Pinch / scroll to zoom
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.controlChip,
                autoRotate && { backgroundColor: 'rgba(211, 47, 47, 0.14)', borderColor: '#D32F2F' },
              ]}
              onPress={() => setAutoRotate((prev) => !prev)}
            >
              <Ionicons name={autoRotate ? 'pause' : 'play'} size={14} color="#D32F2F" />
              <Text style={styles.controlChipText}>{autoRotate ? 'Auto' : 'Paused'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.closeModalBtn, { marginLeft: 6, backgroundColor: 'rgba(211, 47, 47, 0.1)' }]}
              onPress={() => setResetSignal((n) => n + 1)}
            >
              <Ionicons name="refresh" size={18} color="#D32F2F" />
            </TouchableOpacity>
          </View>

          <View style={styles.viewerContainer}>
            <Web360Viewer
              imageUrl={getResolvedUri(selectedScene.panoramaImage)}
              autoRotate={autoRotate}
              resetSignal={resetSignal}
            />
          </View>

          {/* Bottom Scene Switcher Bar */}
          <View style={[styles.sceneSwitcherBar, { borderTopColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {allScenes.map((sceneItem) => {
                const isSelected = sceneItem.id === selectedScene.id;
                return (
                  <TouchableOpacity
                    key={sceneItem.id}
                    style={[
                      styles.scenePill,
                      {
                        borderColor: isSelected ? '#D32F2F' : isDark ? '#2D3748' : '#CBD5E0',
                        backgroundColor: isSelected ? '#D32F2F' : 'transparent',
                      },
                    ]}
                    onPress={() => setSelectedScene(sceneItem)}
                  >
                    <Text
                      style={[
                        styles.scenePillText,
                        { color: isSelected ? '#FFFFFF' : isDark ? '#CBD5E0' : '#4A5568' },
                      ]}
                      numberOfLines={1}
                    >
                      {sceneItem.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(211, 47, 47, 0.08)',
    borderColor: 'rgba(211, 47, 47, 0.15)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  profileChipText: {
    color: '#D32F2F',
    fontSize: 12,
    fontWeight: 'bold',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  introText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
    marginBottom: 16,
  },
  uploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  uploadSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D32F2F',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  uploadBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tileCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    overflow: 'hidden',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    color: '#D32F2F',
    fontSize: 10,
    fontWeight: 'bold',
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  imageContainer: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 14,
  },
  renderImage: {
    width: '100%',
    height: '100%',
  },
  floating360Btn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D32F2F',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  floating360Text: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  btnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 10,
  },
  btnOutlineText: {
    fontSize: 13,
    fontWeight: '600',
  },
  btnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D32F2F',
    borderRadius: 12,
    paddingVertical: 10,
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeModalBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(211, 47, 47, 0.35)',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  controlChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D32F2F',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  modalSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  viewerContainer: {
    flex: 1,
    width: '100%',
    padding: 12,
  },
  webCanvasWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  viewerOverlayStatus: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 15, 25, 0.65)',
  },
  viewerStatusText: {
    color: '#FFFFFF',
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  sceneSwitcherBar: {
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  scenePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  scenePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  },
  fullscreenImageContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  vrViewerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 9999,
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
  },
  errorContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#111827',
    borderRadius: 16,
  },
  errorText: {
    color: '#FF5B80',
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },
  floatingCloseBtn: {
    position: 'absolute',
    top: 40,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  nativeFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  nativeFallbackText: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#718096',
  },
});

const lightStyles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F7FAFC',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  textPrimary: {
    color: '#1A202C',
  },
  textSecondary: {
    color: '#4A5568',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
});

const darkStyles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#0B0F19',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  textPrimary: {
    color: '#FFFFFF',
  },
  textSecondary: {
    color: '#A0AEC0',
  },
  card: {
    backgroundColor: '#161F30',
    borderColor: '#1E293B',
  },
});
