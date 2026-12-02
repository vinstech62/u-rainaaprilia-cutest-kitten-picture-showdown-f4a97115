// Cutest Kitten Picture Showdown — make.fun program/v1 entry.
//
// The program writes one AI-generated picture of a cute kitten to the
// output directory. The picture itself (entry.png) is shipped in this
// repository next to this file; the sandbox has no network access, so the
// program simply copies the bundled asset, byte for byte, every run.
// That makes the output fully deterministic: same input, same output.
//
// Fix (2026-12-02): the program never chmods an output directory it
// did not create itself — the grader's /output mount is root-owned
// and an unconditional chmod there threw EPERM and exited 1.

const fs = require("node:fs");
const path = require("node:path");

// The PNG file signature: every valid PNG starts with these 8 bytes.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Bounty limit: the entry picture must be at most 1 MiB.
const MAX_BYTES = 1024 * 1024;

function main() {
  // Where the grader wants the picture. Defaults to /output.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

  // The bundled picture lives right next to this script.
  const srcPath = path.join(__dirname, "entry.png");
  const outPath = path.join(outDir, "entry.png");

  // Read the bundled asset.
  const data = fs.readFileSync(srcPath);

  // Validate before copying anything: real PNG, within the size limit.
  if (data.length < PNG_MAGIC.length || !data.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error("entry.png is not a valid PNG file (bad magic bytes)");
  }
  if (data.length > MAX_BYTES) {
    throw new Error(
      `entry.png is ${data.length} bytes, over the 1 MiB limit (${MAX_BYTES})`
    );
  }

  // Also check the IHDR dimensions: the bounty caps the picture at
  // 1024x1024 pixels. Width and height are big-endian uint32s at
  // offsets 16 and 20 in the PNG header (needs at least 24 bytes).
  if (data.length < 24) {
    throw new Error("entry.png is too short to contain a PNG IHDR chunk");
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width > 1024 || height > 1024) {
    throw new Error(`entry.png is ${width}x${height}, over the 1024x1024 limit`);
  }

  // Create the output directory if needed, then make sure the grader
  // can read it: a freshly created temp dir can be 0700, which stops
  // the grading run, so force 0755 right after creating it — but ONLY
  // when this program created the directory itself. The grader's
  // /output is a root-owned mount (0777) and the program runs as
  // uid 65534, so chmodding a pre-existing directory throws EPERM and
  // kills the run. A directory that already exists is left untouched.
  const dirExisted = fs.existsSync(outDir);
  fs.mkdirSync(outDir, { recursive: true });
  if (!dirExisted) {
    try {
      fs.chmodSync(outDir, 0o755);
    } catch {
      // The directory was created but its mode cannot be changed
      // (e.g. a mounted filesystem). The write below still works,
      // so a chmod failure must never fail the run.
    }
  }

  // Copy the picture byte for byte — deterministic by construction.
  fs.writeFileSync(outPath, data);

  // The written file must be readable by the grader too.
  fs.chmodSync(outPath, 0o644);

  console.log(`wrote ${outPath} (${data.length} bytes)`);
}

main();
