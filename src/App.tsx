/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverModal } from './components/GameOverModal';
import { GameplayHUD } from './components/GameplayHUD';
import { GarageModal } from './components/GarageModal';
import { LevelCompleteModal } from './components/LevelCompleteModal';
import { LevelSelect } from './components/LevelSelect';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { gameAudio } from './game/audio';
import {
  MAPS,
  MASCOT_IMAGE_URL,
  MAX_UPGRADE_LEVEL,
  UPGRADE_META,
  VEHICLES,
  getNextMapId,
} from './game/config';
import { DlicomGameEngine } from './game/engine';
import { computeSequentialUnlocks, loadSave, persistSave } from './game/storage';
import {
  GameScreen,
  GraphicsQuality,
  HudSnapshot,
  MapId,
  PlayerSave,
  UpgradeKey,
  VehicleId,
} from './game/types';

function createInitialHud(save: PlayerSave): HudSnapshot {
  return {
    distance: 0,
    finishDistance: MAPS[save.selectedMap].finishDistance,
    bestDistance: save.bestDistance[save.selectedMap] || 0,
    fuel: 100,
    maxFuel: 100,
    runCoins: 0,
    totalCoins: save.coins,
    speedKmh: 0,
    rpmRatio: 0,
    flips: 0,
    airTime: 0,
    runTime: 0,
    surfaceTag: 'normal',
    gameOverReason: null,
    isNewRecord: false,
    banner: null,
    outOfFuelTimer: 0,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DlicomGameEngine | null>(null);
  const saveRef = useRef<PlayerSave>(loadSave());

  const [save, setSave] = useState<PlayerSave>(() => saveRef.current);
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [mascotUrl, setMascotUrl] = useState<string>(MASCOT_IMAGE_URL);
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(saveRef.current));
  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [unlockedMapNotice, setUnlockedMapNotice] = useState<string | null>(null);
  const [completionInfo, setCompletionInfo] = useState<{
    runTime: number;
    bonusCoins: number;
    runCoins: number;
    flips: number;
    isNewBestTime: boolean;
  } | null>(null);
  const [garageOrigin, setGarageOrigin] = useState<GameScreen>('menu');
  const [transitionVeil, setTransitionVeil] = useState(false);
  const veilTimerRef = useRef<number | null>(null);

  const pulseTransitionVeil = useCallback(() => {
    setTransitionVeil(true);
    if (veilTimerRef.current !== null) {
      window.clearTimeout(veilTimerRef.current);
    }
    veilTimerRef.current = window.setTimeout(() => {
      setTransitionVeil(false);
      veilTimerRef.current = null;
    }, 180);
  }, []);

  useEffect(() => {
    return () => {
      if (veilTimerRef.current !== null) {
        window.clearTimeout(veilTimerRef.current);
      }
    };
  }, []);

  const commitSave = useCallback((updater: (prev: PlayerSave) => PlayerSave) => {
    const next = updater(saveRef.current);
    saveRef.current = next;
    persistSave(next);
    setSave(next);
    engineRef.current?.syncSaveData(
      next.selectedMap,
      next.selectedVehicle,
      next.upgrades,
      next.bestDistance[next.selectedMap] || 0,
      next.coins,
    );
    return next;
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    gameAudio.setEnabled(saveRef.current.soundEnabled);

    const engine = new DlicomGameEngine(
      mountRef.current,
      saveRef.current.selectedMap,
      saveRef.current.selectedVehicle,
      saveRef.current.upgrades,
      saveRef.current.bestDistance[saveRef.current.selectedMap] || 0,
      saveRef.current.coins,
      {
        onAssetsReady: (cleanUrl) => {
          setMascotUrl(cleanUrl);
        },
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onCoinsEarned: (amount) => {
          const nextCoins = saveRef.current.coins + amount;
          saveRef.current = { ...saveRef.current, coins: nextCoins };
          persistSave(saveRef.current);
          setSave((prev) => ({ ...prev, coins: nextCoins }));
        },
        onFlipCompleted: () => {
          const nextFlips = saveRef.current.totalFlips + 1;
          saveRef.current = { ...saveRef.current, totalFlips: nextFlips };
          persistSave(saveRef.current);
        },
        onLevelCompleted: ({ distance, runCoins, bonusCoins, flips, runTime, isNewRecord }) => {
          const currentMap = saveRef.current.selectedMap;
          const prevCompleted = saveRef.current.completedMaps;
          const nextCompleted = prevCompleted.includes(currentMap)
            ? [...prevCompleted]
            : [...prevCompleted, currentMap];
          const nextUnlocked = computeSequentialUnlocks(nextCompleted);

          const nextMapId = getNextMapId(currentMap);
          const newlyUnlocked =
            nextMapId && !saveRef.current.unlockedMaps.includes(nextMapId) && nextUnlocked.includes(nextMapId)
              ? MAPS[nextMapId].name
              : null;

          const prevBestTime = saveRef.current.bestTimes[currentMap] || 0;
          const isNewBestTime = prevBestTime === 0 || runTime < prevBestTime;
          const nextBestTimes = {
            ...saveRef.current.bestTimes,
            [currentMap]: isNewBestTime ? runTime : prevBestTime,
          };

          const nextBest = {
            ...saveRef.current.bestDistance,
            [currentMap]: Math.max(saveRef.current.bestDistance[currentMap] || 0, distance),
          };

          saveRef.current = {
            ...saveRef.current,
            bestDistance: nextBest,
            bestTimes: nextBestTimes,
            completedMaps: nextCompleted,
            unlockedMaps: nextUnlocked,
          };
          persistSave(saveRef.current);
          setSave(saveRef.current);
          setUnlockedMapNotice(newlyUnlocked);
          setCompletionInfo({
            runTime,
            bonusCoins,
            runCoins,
            flips,
            isNewBestTime,
          });
          setGasPressed(false);
          setBrakePressed(false);
          setScreen('complete');
          if (isNewRecord) {
            setHud((h) => ({ ...h, bestDistance: nextBest[currentMap], isNewRecord: true }));
          }
        },
        onRunEnded: ({ distance, isNewRecord }) => {
          const currentMap = saveRef.current.selectedMap;
          const nextBest = {
            ...saveRef.current.bestDistance,
            [currentMap]: Math.max(saveRef.current.bestDistance[currentMap] || 0, distance),
          };

          saveRef.current = {
            ...saveRef.current,
            bestDistance: nextBest,
          };
          persistSave(saveRef.current);
          setSave(saveRef.current);
          setUnlockedMapNotice(null);
          setGasPressed(false);
          setBrakePressed(false);
          setScreen('gameover');
          if (isNewRecord) {
            setHud((h) => ({ ...h, bestDistance: nextBest[currentMap], isNewRecord: true }));
          }
        },
      },
      saveRef.current.graphicsQuality,
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleGasChange = useCallback((pressed: boolean) => {
    engineRef.current?.setInput({ gas: pressed });
    setGasPressed((prev) => (prev === pressed ? prev : pressed));
  }, []);

  const handleBrakeChange = useCallback((pressed: boolean) => {
    engineRef.current?.setInput({ brake: pressed });
    setBrakePressed((prev) => (prev === pressed ? prev : pressed));
  }, []);

  const startRace = useCallback(
    (overrideMap?: MapId) => {
      gameAudio.unlock();
      gameAudio.playClick();
      const switchingMap = Boolean(overrideMap && overrideMap !== saveRef.current.selectedMap);
      if (switchingMap) {
        pulseTransitionVeil();
      }
      if (overrideMap && overrideMap !== saveRef.current.selectedMap) {
        if (!saveRef.current.unlockedMaps.includes(overrideMap)) return;
        commitSave((prev) => ({ ...prev, selectedMap: overrideMap }));
      }
      setUnlockedMapNotice(null);
      setCompletionInfo(null);
      setGasPressed(false);
      setBrakePressed(false);
      setScreen('playing');
      engineRef.current?.startOrRestartLevel();
    },
    [commitSave, pulseTransitionVeil],
  );

  const navigateScreen = useCallback((target: GameScreen) => {
    gameAudio.unlock();
    gameAudio.playClick();
    setGasPressed(false);
    setBrakePressed(false);
    setScreen(target);
    engineRef.current?.setScreen(target);
  }, []);

  const handleToggleSound = useCallback(() => {
    gameAudio.unlock();
    const nextEnabled = !saveRef.current.soundEnabled;
    gameAudio.setEnabled(nextEnabled);
    commitSave((prev) => ({ ...prev, soundEnabled: nextEnabled }));
    if (nextEnabled) gameAudio.playClick();
  }, [commitSave]);

  const handleSetGraphicsQuality = useCallback(
    (quality: GraphicsQuality) => {
      gameAudio.unlock();
      gameAudio.playClick();
      engineRef.current?.setGraphicsQuality(quality);
      commitSave((prev) => ({ ...prev, graphicsQuality: quality }));
    },
    [commitSave],
  );

  const handleSelectMap = useCallback(
    (mapId: MapId) => {
      if (!saveRef.current.unlockedMaps.includes(mapId)) return;
      gameAudio.playClick();
      if (mapId !== saveRef.current.selectedMap) {
        pulseTransitionVeil();
      }
      commitSave((prev) => ({ ...prev, selectedMap: mapId }));
    },
    [commitSave, pulseTransitionVeil],
  );

  const handleSelectVehicle = useCallback(
    (vehicleId: VehicleId) => {
      if (!saveRef.current.unlockedVehicles.includes(vehicleId)) return;
      gameAudio.playClick();
      commitSave((prev) => ({ ...prev, selectedVehicle: vehicleId }));
    },
    [commitSave],
  );

  const handleUnlockVehicle = useCallback(
    (vehicleId: VehicleId) => {
      const spec = VEHICLES[vehicleId];
      if (saveRef.current.unlockedVehicles.includes(vehicleId)) return;
      if (saveRef.current.coins < spec.unlockPrice) return;
      gameAudio.unlock();
      gameAudio.playUpgrade();
      commitSave((prev) => ({
        ...prev,
        coins: prev.coins - spec.unlockPrice,
        unlockedVehicles: [...prev.unlockedVehicles, vehicleId],
        selectedVehicle: vehicleId,
      }));
      engineRef.current?.triggerUpgradeCelebration();
    },
    [commitSave],
  );

  const handleUpgrade = useCallback(
    (key: UpgradeKey) => {
      const level = saveRef.current.upgrades[key];
      if (level >= MAX_UPGRADE_LEVEL) return;
      const cost = UPGRADE_META[key].costs[level - 1];
      if (saveRef.current.coins < cost) return;
      gameAudio.unlock();
      gameAudio.playUpgrade();
      commitSave((prev) => ({
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: prev.upgrades[key] + 1,
        },
      }));
      engineRef.current?.triggerUpgradeCelebration();
    },
    [commitSave],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (screen === 'playing') {
        if (
          e.code === 'ArrowRight' ||
          e.code === 'KeyD' ||
          e.code === 'ArrowUp' ||
          e.code === 'KeyW' ||
          e.code === 'Space'
        ) {
          handleGasChange(true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowDown' || e.code === 'KeyS') {
          handleBrakeChange(true);
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
          navigateScreen('paused');
        } else if (e.code === 'KeyR') {
          startRace();
        }
      } else if (screen === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        navigateScreen('playing');
      } else if (screen === 'gameover' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR')) {
        startRace();
      } else if (screen === 'complete' && (e.code === 'Enter' || e.code === 'Space')) {
        const nextId = getNextMapId(saveRef.current.selectedMap);
        startRace(nextId ?? saveRef.current.selectedMap);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowRight' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW' ||
        e.code === 'Space'
      ) {
        handleGasChange(false);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        handleBrakeChange(false);
      }
    };

    const onBlur = () => {
      handleGasChange(false);
      handleBrakeChange(false);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, handleGasChange, handleBrakeChange, navigateScreen, startRace]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c0f12]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {screen === 'menu' && (
        <MainMenu
          coins={save.coins}
          selectedMap={save.selectedMap}
          selectedVehicle={save.selectedVehicle}
          bestDistance={save.bestDistance[save.selectedMap] || 0}
          soundEnabled={save.soundEnabled}
          mascotUrl={mascotUrl}
          onStart={() => startRace()}
          onOpenLevels={() => navigateScreen('levels')}
          onOpenGarage={() => {
            setGarageOrigin('menu');
            navigateScreen('garage');
          }}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen === 'levels' && (
        <LevelSelect
          coins={save.coins}
          selectedMap={save.selectedMap}
          unlockedMaps={save.unlockedMaps}
          completedMaps={save.completedMaps}
          bestDistance={save.bestDistance}
          bestTimes={save.bestTimes}
          onSelectMap={handleSelectMap}
          onPlayMap={(mapId) => startRace(mapId)}
          onBack={() => navigateScreen('menu')}
        />
      )}

      {screen === 'garage' && (
        <GarageModal
          coins={save.coins}
          selectedVehicle={save.selectedVehicle}
          unlockedVehicles={save.unlockedVehicles}
          upgrades={save.upgrades}
          onSelectVehicle={handleSelectVehicle}
          onUnlockVehicle={handleUnlockVehicle}
          onUpgrade={handleUpgrade}
          onPlay={() => startRace()}
          onBack={() =>
            navigateScreen(garageOrigin === 'gameover' || garageOrigin === 'complete' ? 'menu' : garageOrigin)
          }
        />
      )}

      {screen === 'playing' && (
        <GameplayHUD
          hud={hud}
          mapId={save.selectedMap}
          gasPressed={gasPressed}
          brakePressed={brakePressed}
          soundEnabled={save.soundEnabled}
          onGasChange={handleGasChange}
          onBrakeChange={handleBrakeChange}
          onPause={() => navigateScreen('paused')}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          mapName={MAPS[save.selectedMap].name}
          graphicsQuality={save.graphicsQuality}
          onChangeGraphicsQuality={handleSetGraphicsQuality}
          onResume={() => navigateScreen('playing')}
          onRestart={() => startRace()}
          onGarage={() => {
            setGarageOrigin('menu');
            navigateScreen('garage');
          }}
          onMenu={() => navigateScreen('menu')}
        />
      )}

      {screen === 'complete' && completionInfo && (
        <LevelCompleteModal
          mapId={save.selectedMap}
          runTime={completionInfo.runTime}
          bestTime={save.bestTimes[save.selectedMap] || completionInfo.runTime}
          runCoins={completionInfo.runCoins}
          bonusCoins={completionInfo.bonusCoins}
          totalCoins={save.coins}
          flips={completionInfo.flips}
          isNewBestTime={completionInfo.isNewBestTime}
          unlockedNextName={unlockedMapNotice}
          mascotUrl={mascotUrl}
          onNextLevel={(nextId) => startRace(nextId)}
          onReplay={() => startRace()}
          onOpenLevels={() => navigateScreen('levels')}
          onOpenGarage={() => {
            setGarageOrigin('complete');
            navigateScreen('garage');
          }}
          onMenu={() => navigateScreen('menu')}
        />
      )}

      {screen === 'gameover' && (
        <GameOverModal
          reason={hud.gameOverReason}
          mapId={save.selectedMap}
          distance={hud.distance}
          bestDistance={save.bestDistance[save.selectedMap] || hud.bestDistance}
          runCoins={hud.runCoins}
          totalCoins={save.coins}
          flips={hud.flips}
          isNewRecord={hud.isNewRecord}
          mascotUrl={mascotUrl}
          unlockedMapNotice={unlockedMapNotice}
          onRestart={() => startRace()}
          onOpenGarage={() => {
            setGarageOrigin('gameover');
            navigateScreen('garage');
          }}
          onOpenLevels={() => navigateScreen('levels')}
          onMenu={() => navigateScreen('menu')}
        />
      )}

      {/* Smooth lightweight level transition veil (opacity only, zero blur) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-40 bg-[#0c0f12] transition-opacity duration-200 ${
          transitionVeil ? 'opacity-75' : 'opacity-0'
        }`}
      />
    </div>
  );
}
