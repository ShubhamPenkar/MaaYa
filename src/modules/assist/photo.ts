export async function prepare(file: File) {
  if (
    !file.size ||
    file.size > 8388608 ||
    !(
      /^(image\/(jpeg|png|heic|heif))$/.test(file.type) ||
      (!file.type && /\.heic$/i.test(file.name))
    )
  )
    throw Error();
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    const { heicTo } = await import("heic-to/next");
    image = await heicTo({ blob: file, type: "bitmap" });
  }
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.72, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 900000)
        return new File([blob], "sample.jpg", { type: blob.type });
    }
    throw Error();
  } finally {
    image.close();
  }
}
