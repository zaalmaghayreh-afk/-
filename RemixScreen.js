// RemixScreen.js
// شاشة "قلّد التحدي": الفيديو الأصلي فوق والكاميرا تحت، ويتسجل فيديو مربوط بالأصلي.
// التثبيت:  npx expo install expo-camera expo-video

import { useRef, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase } from '../supabase'; // عدّل المسار حسب مشروعك

export default function RemixScreen({ route, navigation }) {
  const { parent } = route.params; // الفيديو الأصلي (لازم فيه id و video_url)
  const cam = useRef(null);
  const [recording, setRecording] = useState(false);
  const [camPerm, askCam] = useCameraPermissions();
  const [micPerm, askMic] = useMicrophonePermissions();

  const player = useVideoPlayer(parent.video_url, (p) => {
    p.loop = true;
    p.muted = true;
  });

  if (!camPerm?.granted || !micPerm?.granted) {
    return (
      <TouchableOpacity
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
        onPress={() => {
          askCam();
          askMic();
        }}
      >
        <Text>اسمح بالكاميرا والمايك</Text>
      </TouchableOpacity>
    );
  }

  const start = async () => {
    setRecording(true);
    player.currentTime = 0;
    player.play(); // الأصلي يشتغل مع تصويرك
    try {
      const result = await cam.current.recordAsync({ maxDuration: 30 });
      player.pause();
      setRecording(false);
      await upload(result.uri);
    } catch (e) {
      setRecording(false);
      console.warn('Recording error:', e);
    }
  };

  const stop = () => cam.current?.stopRecording();

  const upload = async (uri) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const buf = await (await fetch(uri)).arrayBuffer();
    const path = `${user.id}/${Date.now()}.mp4`;

    // اسم الـ bucket: videos (غيّره لو اسمه مختلف عندك)
    const { error: upErr } = await supabase.storage
      .from('videos')
      .upload(path, buf, { contentType: 'video/mp4' });
    if (upErr) {
      console.warn('Upload error:', upErr);
      return;
    }

    const { data } = supabase.storage.from('videos').getPublicUrl(path);

    await supabase.from('videos').insert({
      user_id: user.id,
      video_url: data.publicUrl,
      parent_id: parent.id, // الربط بالفيديو الأصلي
    });

    await supabase.rpc('inc_remix', { vid: parent.id });
    navigation.goBack();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <VideoView player={player} style={{ flex: 1 }} nativeControls={false} />
      <CameraView ref={cam} style={{ flex: 1 }} facing="front" mode="video" />
      <TouchableOpacity
        onPress={recording ? stop : start}
        style={{
          position: 'absolute',
          bottom: 30,
          alignSelf: 'center',
          width: 70,
          height: 70,
          borderRadius: 35,
          backgroundColor: recording ? '#888' : 'red',
        }}
      />
    </View>
  );
}

/*
زر التقليد (حطه على كل فيديو في الفيد):

<TouchableOpacity onPress={() => navigation.navigate('Remix', { parent: video })}>
  <Text>🎬 قلّد التحدي {video.remix_count > 0 ? `(${video.remix_count})` : ''}</Text>
</TouchableOpacity>

وسجّل الشاشة في الـ Navigator باسم Remix.
*/
