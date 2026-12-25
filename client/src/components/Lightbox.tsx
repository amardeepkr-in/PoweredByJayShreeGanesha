import SculptureViewer from "./SculptureViewer";

interface LightboxProps {
  index: number;
  onClose: () => void;
  onStep: (delta: number) => void;
}

/**
 * Full-screen 3D/4D sculpture inspector (replaces legacy 2D image lightbox)
 * with keyboard & button stepping across all twelve worlds.
 */
export default function Lightbox({ index, onClose, onStep }: LightboxProps) {
  return (
    <SculptureViewer
      worldIndex={index}
      motion={true}
      onClose={onClose}
      onStep={onStep}
    />
  );
}
