// script.js - Custom JavaScript for the multifunctional web app

// File Converter Module
// Handles drag-and-drop and placeholder conversion simulation
const converterArea = document.getElementById('converterArea');
const fileInput = document.getElementById('fileInput');
const convertBtn = document.getElementById('convertBtn');
const converterResult = document.getElementById('converterResult');
// Store the last selected files so Convert can act on them
let selectedFiles = null;
// Store the last selected files so Convert can act on them

// Drag-and-drop event listeners for file input
converterArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    converterArea.classList.add('bg-light'); // Highlight on drag over
});

converterArea.addEventListener('dragleave', () => {
    converterArea.classList.remove('bg-light');
});

converterArea.addEventListener('drop', (e) => {
    e.preventDefault();
    converterArea.classList.remove('bg-light');
    const files = e.dataTransfer.files;
    handleFiles(files);
});

// Click to select files
converterArea.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

// Placeholder function to handle files (simulates conversion)
function handleFiles(files) {
    // Keep a reference to the FileList so the Convert button can use it
    selectedFiles = files;
    const list = Array.from(files).map(f => `<li>${f.name} (${Math.round(f.size/1024)} KB)</li>`).join('');
    converterResult.innerHTML = `
        <p>Files selected: ${files.length}. Supported conversions: PDF ↔ Word, JPG → PDF.</p>
        <ul>${list}</ul>
        <p>Click "Convert" to upload and process files on the server, then download results.</p>
    `;
}

// Simulate conversion button
convertBtn.addEventListener('click', () => {
    // Ensure there are files to process
    if (!selectedFiles || selectedFiles.length === 0) {
        converterResult.innerHTML = '<p class="text-danger">No files selected. Drop or choose files first.</p>';
        return;
    }

    // Upload files to backend for real conversion
    (async () => {
        const fd = new FormData();
        Array.from(selectedFiles).forEach(f => fd.append('files[]', f));
        converterResult.innerHTML = '<p>Uploading and converting...</p>';
        try {
            const resp = await fetch('/convert', { method: 'POST', body: fd });
            if (!resp.ok) {
                const txt = await resp.text();
                converterResult.innerHTML = `<p class="text-danger">Server error: ${resp.status} ${txt}</p>`;
                return;
            }
            const data = await resp.json();
            if (!data.results) {
                converterResult.innerHTML = '<p class="text-danger">Invalid server response.</p>';
                return;
            }
            const items = data.results.map(r => {
                if (r.url) {
                    return `<li>${r.input} → ${r.output} <a class="btn btn-success btn-sm ms-2" href="${r.url}" download>Download</a></li>`;
                } else {
                    return `<li>${r.input} — <span class="text-danger">${r.error}</span></li>`;
                }
            }).join('');
            converterResult.innerHTML = `<p class="text-success">Conversion finished:</p><ul>${items}</ul>`;
        } catch (err) {
            console.error(err);
            converterResult.innerHTML = `<p class="text-danger">Network or server error: ${err.message}</p>`;
        }
    })();
});

// Grade Predictor Module
// Handles adding/removing course rows and calculating cumulative IPK
const gradeForm = document.getElementById('gradeForm');
const addCourseBtn = document.getElementById('addCourse');
const coursesContainer = document.getElementById('courses');
const gradeResult = document.getElementById('gradeResult');

// Letter grade to grade point mapping (A, B, C, D, E)
const gradePoints = {
    'A': 4.0,
    'B': 3.0,
    'C': 2.0,
    'D': 1.0,
    'E': 0.0
};

// Add new course row
addCourseBtn.addEventListener('click', () => {
    const courseDiv = document.createElement('div');
    courseDiv.className = 'course-row mb-3';
    courseDiv.innerHTML = `
        <div class="row g-2 align-items-center">
            <div class="col-md-5">
                <input type="text" class="form-control" placeholder="Nama Mata Kuliah" required>
            </div>
            <div class="col-md-2">
                <input type="number" class="form-control" placeholder="SKS" min="1" value="3" required>
            </div>
            <div class="col-md-3">
                <select class="form-select" required>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                    <option value="E">E</option>
                </select>
            </div>
            <div class="col-md-2">
                <button type="button" class="btn btn-danger remove-course">Remove</button>
            </div>
        </div>
    `;
    coursesContainer.appendChild(courseDiv);
    attachCourseRemove();
});

function attachCourseRemove() {
    document.querySelectorAll('.remove-course').forEach(btn => {
        btn.removeEventListener('click', removeCourseHandler);
        btn.addEventListener('click', removeCourseHandler);
    });
}

function removeCourseHandler(e) {
    e.target.closest('.course-row').remove();
}

attachCourseRemove();

// Calculate cumulative IPK on form submit
gradeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const currentSks = parseFloat(document.getElementById('currentSks').value) || 0;
    const currentIpk = parseFloat(document.getElementById('currentIpk').value) || 0;

    const rows = document.querySelectorAll('.course-row');
    if (!rows || rows.length === 0) {
        gradeResult.innerHTML = '<p class="text-danger">Tambahkan setidaknya satu mata kuliah.</p>';
        return;
    }

    let newTotalSks = 0;
    let newWeightedSum = 0;
    const details = [];

    for (const row of rows) {
        const name = row.querySelector('input[type="text"]').value || 'Mata Kuliah';
        const sks = parseFloat(row.querySelector('input[type="number"]').value) || 0;
        const letter = row.querySelector('select').value;
        if (sks <= 0) {
            gradeResult.innerHTML = `<p class="text-danger">SKS untuk ${name} harus lebih besar dari 0.</p>`;
            return;
        }
        const gp = gradePoints[letter];
        newTotalSks += sks;
        newWeightedSum += gp * sks;
        details.push({ name, sks, letter, gp });
    }

    // Compute final cumulative GPA
    const totalSksAll = currentSks + newTotalSks;
    const totalQualityPoints = (currentIpk * currentSks) + newWeightedSum;
    const finalIpk = totalSksAll > 0 ? (totalQualityPoints / totalSksAll) : 0;

    // Build result HTML
    let html = `<p><strong>Hasil Perhitungan:</strong></p>`;
    html += `<p>SKS baru: ${newTotalSks} — Total SKS akhir: ${totalSksAll}</p>`;
    html += `<p>Prediksi IPK akhir: <strong>${finalIpk.toFixed(2)}</strong></p>`;
    html += '<ul>';
    details.forEach(d => html += `<li>${d.name} — ${d.sks} SKS — ${d.letter} (${d.gp.toFixed(2)})</li>`);
    html += '</ul>';

    // Provide simple advice
    let advice = '';
    if (finalIpk >= 3.5) {
        advice = 'IPK sangat baik — pertahankan konsistensi dan fokus pada mata kuliah inti.';
    } else if (finalIpk >= 3.0) {
        advice = 'IPK baik — dengan sedikit peningkatan pada beberapa mata kuliah, Anda dapat mencapai IPK lebih tinggi.';
    } else if (finalIpk >= 2.5) {
        advice = 'IPK sedang — pertimbangkan meningkatkan nilai di mata kuliah dengan bobot SKS besar atau ikut bantuan belajar.';
    } else {
        advice = 'IPK rendah — pertimbangkan retake pada mata kuliah kunci, konseling akademik, atau menambah jam belajar.';
    }

    html += `<p class="text-muted"><strong>Saran:</strong> ${advice}</p>`;
    gradeResult.innerHTML = html;
});

// Motivation & Clock Module
// Displays real-time clock and daily motivation quote
const currentTimeEl = document.getElementById('currentTime');
const currentDateEl = document.getElementById('currentDate');
const motivationTextEl = document.getElementById('motivationText');

// Array of motivation quotes (one per day of the month, cycling if needed)
const motivationQuotes = [
    "Believe you can and you're halfway there.",
    "The only way to do great work is to love what you do.",
    "Keep pushing forward; every step counts.",
    "Success is not final, failure is not fatal.",
    "Dream big and dare to fail.",
    // Add more quotes as needed...
];

// Update clock and motivation every second
function updateClockAndMotivation() {
    const now = new Date();
    currentTimeEl.textContent = now.toLocaleTimeString();
    currentDateEl.textContent = now.toLocaleDateString();
    
    // Select quote based on day of the month (unique per date)
    const dayOfMonth = now.getDate() - 1; // 0-based index
    const quoteIndex = dayOfMonth % motivationQuotes.length;
    motivationTextEl.textContent = motivationQuotes[quoteIndex];
}

// Initial update and set interval
updateClockAndMotivation();
setInterval(updateClockAndMotivation, 1000);