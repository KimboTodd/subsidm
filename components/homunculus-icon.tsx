import Image from 'next/image';

export function HomunculusIcon({
  size,
  className,
}: {
  size: number;
  className?: string;
}) {
  return (
    <Image
      src="/homunculus.png"
      alt=""
      width={size}
      height={size}
      className={className}
    />
  );
}
