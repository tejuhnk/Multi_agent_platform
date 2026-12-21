/**
 * Verifies the exact frontend auto-open gate logic against real artifact payload
 * shapes captured from each agent during earlier end-to-end test runs.
 */
const isCodingArtifact = (artifact) => {
    return String(artifact?.type || "").toLowerCase() === "project" &&
        Array.isArray(artifact?.files) &&
        artifact.files.length > 0
}

const cases = [
  ["Coding generation", { type: "Project", title: "hello page",
     files: [{name:"index.html",content:"<h1>Hi</h1>"},{name:"style.css",content:""},
             {name:"script.js",content:""}], id: 1 }, true],
  ["Coding modification (same id)", { type: "Project", title: "hello page",
     files: [{name:"index.html",content:"<h1>v2</h1>"},{name:"style.css",content:"body{}"},
             {name:"script.js",content:""}], id: 1 }, true],
  ["PDF agent artifact", { type: "PDF", title: "Doc", s3Key: "pdf-x.pdf",
     files: [{name:"structure.json",content:"{}"}] }, false],
  ["PPT agent artifact", { type: "PPT", title: "Deck", s3Key: "ppt-x.pptx",
     files: [{name:"structure.json",content:"{}"}] }, false],
  ["Vision agent artifact", { type: "Image", title: "img", s3Key: "image-x.png", files: [] }, false],
  ["Chat response (artifacts [])", null, false],
  ["Search response (images only)", null, false],
  ["Malformed artifact (no files)", { type: "Project", files: [] }, false],
]

let pass = 0
for (const [label, artifact, expected] of cases) {
    const artifacts = artifact ? [artifact] : []
    const opens = artifacts.length > 0 && isCodingArtifact(artifacts[0])
    const ok = opens === expected
    if (ok) pass++
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}  -> auto-open=${opens}`)
}
console.log(`\n${pass}/${cases.length} gate checks passed`)
