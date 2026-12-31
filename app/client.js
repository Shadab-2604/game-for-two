export async function api(d) {
  const file = d instanceof FormData;
  const res = await fetch(
    "/api/game",
    d
      ? {
          method: "POST",
          headers: file
            ? { "x-isle": "1" }
            : { "x-isle": "1", "Content-Type": "application/json" },
          body: file ? d : JSON.stringify(d),
        }
      : { cache: "no-store" },
  );
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("Upload failed. Try a smaller file.");
  const data = await res.json();
  if (data.error) throw Error(data.error);
  return data;
}
export async function upload(file) {
  const form = new FormData();
  if (file.type === "audio/mpeg") form.append("file", file);
  else {
    const pic = await createImageBitmap(file);
    const ratio = Math.min(1, 1440 / Math.max(pic.width, pic.height)),
      c = document.createElement("canvas");
    c.width = pic.width * ratio;
    c.height = pic.height * ratio;
    c.getContext("2d").drawImage(pic, 0, 0, c.width, c.height);
    pic.close();
    let blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.82));
    if (blob?.type !== "image/webp")
      blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.91));
    if (!blob) throw Error("Could not encode this photo");
    form.append(
      "file",
      blob,
      blob.type === "image/webp" ? "memory.webp" : "memory.jpg",
    );
  }
  return api(form);
}
