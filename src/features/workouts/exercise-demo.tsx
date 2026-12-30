import { useEvent } from 'expo';
import { useIsFocused } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import type { Exercise } from '../../domain/workouts';
import { colors, ui } from '../ui';

type Demo = { video: number; poster: ImageSourcePropType };

const demos: Readonly<Partial<Record<string, Demo>>> = {
  'floor-press': {
    video: require('../../../assets/exercises/floor-press.mp4'),
    poster: require('../../../assets/exercises/floor-press.jpg'),
  },
  'goblet-squat': {
    video: require('../../../assets/exercises/goblet-squat.mp4'),
    poster: require('../../../assets/exercises/goblet-squat.jpg'),
  },
  'single-arm-row': {
    video: require('../../../assets/exercises/single-arm-row.mp4'),
    poster: require('../../../assets/exercises/single-arm-row.jpg'),
  },
  'romanian-deadlift': {
    video: require('../../../assets/exercises/romanian-deadlift.mp4'),
    poster: require('../../../assets/exercises/romanian-deadlift.jpg'),
  },
  'lateral-raise': {
    video: require('../../../assets/exercises/lateral-raise.mp4'),
    poster: require('../../../assets/exercises/lateral-raise.jpg'),
  },
  'biceps-curl': {
    video: require('../../../assets/exercises/biceps-curl.mp4'),
    poster: require('../../../assets/exercises/biceps-curl.jpg'),
  },
  'push-up': {
    video: require('../../../assets/exercises/push-up.mp4'),
    poster: require('../../../assets/exercises/push-up.jpg'),
  },
  'split-squat': {
    video: require('../../../assets/exercises/split-squat.mp4'),
    poster: require('../../../assets/exercises/split-squat.jpg'),
  },
  'two-arm-row': {
    video: require('../../../assets/exercises/two-arm-row.mp4'),
    poster: require('../../../assets/exercises/two-arm-row.jpg'),
  },
  'overhead-press': {
    video: require('../../../assets/exercises/overhead-press.mp4'),
    poster: require('../../../assets/exercises/overhead-press.jpg'),
  },
  'glute-bridge': {
    video: require('../../../assets/exercises/glute-bridge.mp4'),
    poster: require('../../../assets/exercises/glute-bridge.jpg'),
  },
  'triceps-extension': {
    video: require('../../../assets/exercises/triceps-extension.mp4'),
    poster: require('../../../assets/exercises/triceps-extension.jpg'),
  },
  plank: {
    video: require('../../../assets/exercises/plank.mp4'),
    poster: require('../../../assets/exercises/plank.jpg'),
  },
};

export function ExerciseDemo({ exercise, playing, onToggle }: {
  exercise: Exercise;
  playing: boolean;
  onToggle: () => void;
}) {
  const focused = useIsFocused();
  const demo = demos[exercise.id];
  if (!demo) {
    return null;
  }

  const active = playing && focused;
  const label = active ? 'Zatrzymaj animację' : 'Odtwórz animację';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} — ${exercise.name}`} onPress={onToggle}>
      <View style={styles.media} pointerEvents="none">
        {active ? <DemoVideo key={exercise.id} demo={demo} /> : <Poster demo={demo} />}
        <Text style={styles.control}>{active ? '■ Zatrzymaj' : '▶ Odtwórz'}</Text>
      </View>
    </Pressable>
  );
}

function DemoVideo({ demo }: { demo: Demo }) {
  const [hasFrame, setHasFrame] = useState(false);
  const player = useVideoPlayer(demo.video, (video) => {
    video.loop = true;
    video.muted = true;
    video.audioMixingMode = 'mixWithOthers';
    video.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  if (status === 'error') {
    return (
      <>
        <Poster demo={demo} />
        <Text style={styles.error} accessibilityLiveRegion="polite">Nie udało się odtworzyć animacji.</Text>
      </>
    );
  }

  return (
    <>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        surfaceType="textureView"
        contentFit="contain"
        nativeControls={false}
        onFirstFrameRender={() => setHasFrame(true)}
      />
      {!hasFrame && <Poster demo={demo} />}
    </>
  );
}

function Poster({ demo }: { demo: Demo }) {
  return <Image source={demo.poster} style={styles.poster} resizeMode="contain" />;
}

const styles = StyleSheet.create({
  media: { width: '100%', aspectRatio: 1.25, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.background },
  poster: { width: '100%', height: '100%' },
  control: {
    position: 'absolute', right: 8, bottom: 8, borderRadius: 16,
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface,
    color: colors.accent, fontSize: 13, fontWeight: '700',
  },
  error: { ...ui.error, position: 'absolute', top: 8, left: 8, right: 8, backgroundColor: colors.surface, padding: 8 },
});
