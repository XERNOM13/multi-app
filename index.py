from flask import Flask, request, jsonify, send_from_directory, abort
import os
import uuid
import subprocess
from PIL import Image

app = Flask(__name__, static_folder='.', static_url_path='')

UPLOAD_DIR = 'uploads'
OUTPUT_DIR = 'outputs'
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)


def unique_name(orig_name, new_ext):
    base = os.path.splitext(orig_name)[0]
    uid = uuid.uuid4().hex[:8]
    return f"{base}_{uid}.{new_ext}"


def run_soffice_convert(input_path, to_ext, outdir):
    # Use LibreOffice / soffice CLI if available
    try:
        subprocess.run([
            'soffice', '--headless', '--convert-to', to_ext, input_path, '--outdir', outdir
        ], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        # LibreOffice names output file based on input; find it
        outname = os.path.splitext(os.path.basename(input_path))[0] + '.' + to_ext
        return os.path.join(outdir, outname)
    except Exception:
        return None


def convert_docx_to_pdf(input_path, output_path):
    # Try docx2pdf first (Windows + MS Word)
    try:
        from docx2pdf import convert
        convert(input_path, output_path)
        return output_path if os.path.exists(output_path) else None
    except Exception:
        pass

    # Fallback to LibreOffice
    soffice_out = run_soffice_convert(input_path, 'pdf', os.path.dirname(output_path))
    if soffice_out and os.path.exists(soffice_out):
        # rename to expected output_path
        os.replace(soffice_out, output_path)
        return output_path
    return None


def convert_pdf_to_docx(input_path, output_path):
    # Prefer LibreOffice for PDF -> DOCX
    soffice_out = run_soffice_convert(input_path, 'docx', os.path.dirname(output_path))
    if soffice_out and os.path.exists(soffice_out):
        os.replace(soffice_out, output_path)
        return output_path
    return None


def convert_image_to_pdf(input_path, output_path):
    try:
        img = Image.open(input_path)
        if img.mode in ("RGBA", "LA"):
            bg = Image.new("RGB", img.size, (255, 255, 255))
            bg.paste(img, mask=img.split()[3])
            img = bg
        else:
            img = img.convert('RGB')
        img.save(output_path, 'PDF', resolution=100.0)
        return output_path
    except Exception:
        return None


@app.route('/')
def index():
    return send_from_directory('.', 'index.html')


@app.route('/convert', methods=['POST'])
def convert_route():
    files = request.files.getlist('files[]') or request.files.getlist('files')
    if not files:
        return jsonify({'error': 'No files uploaded'}), 400

    results = []
    for f in files:
        filename = f.filename
        if not filename:
            continue
        orig_ext = os.path.splitext(filename)[1].lower().lstrip('.')
        save_name = uuid.uuid4().hex + '_' + filename
        in_path = os.path.join(UPLOAD_DIR, save_name)
        f.save(in_path)

        # Decide conversion target
        if orig_ext in ('doc', 'docx'):
            out_name = unique_name(filename, 'pdf')
            out_path = os.path.join(OUTPUT_DIR, out_name)
            ok = convert_docx_to_pdf(in_path, out_path)
            if ok:
                results.append({'input': filename, 'output': out_name, 'url': f'/downloads/{out_name}'})
            else:
                results.append({'input': filename, 'error': 'Conversion to PDF failed'})
        elif orig_ext == 'pdf':
            out_name = unique_name(filename, 'docx')
            out_path = os.path.join(OUTPUT_DIR, out_name)
            ok = convert_pdf_to_docx(in_path, out_path)
            if ok:
                results.append({'input': filename, 'output': out_name, 'url': f'/downloads/{out_name}'})
            else:
                results.append({'input': filename, 'error': 'Conversion to DOCX failed'})
        elif orig_ext in ('jpg', 'jpeg', 'png'):
            out_name = unique_name(filename, 'pdf')
            out_path = os.path.join(OUTPUT_DIR, out_name)
            ok = convert_image_to_pdf(in_path, out_path)
            if ok:
                results.append({'input': filename, 'output': out_name, 'url': f'/downloads/{out_name}'})
            else:
                results.append({'input': filename, 'error': 'Image -> PDF conversion failed'})
        else:
            results.append({'input': filename, 'error': f'Unsupported file type: {orig_ext}'})

    return jsonify({'results': results})


@app.route('/downloads/<path:filename>')
def downloads(filename):
    full = os.path.join(OUTPUT_DIR, filename)
    if not os.path.exists(full):
        abort(404)
    return send_from_directory(OUTPUT_DIR, filename, as_attachment=True)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
