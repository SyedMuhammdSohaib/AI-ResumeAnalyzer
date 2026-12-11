"""Reading uploaded resumes, including files built to break the server."""
import io
import zipfile
from pathlib import Path

import pytest

from app.services.pdf import MAX_DOCX_UNPACKED_SIZE, ResumeValidationError, extract_text
from tests.conftest import make_docx

SAMPLES = Path(__file__).resolve().parent.parent / "sample"


def test_reads_pdf():
    text = extract_text("resume.pdf", (SAMPLES / "sample_resume.pdf").read_bytes())
    assert len(text) > 50


def test_reads_docx_paragraphs_and_tables_once():
    from docx import Document

    doc = Document()
    doc.add_paragraph("Ali Khan")
    table = doc.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Skills"
    table.cell(0, 1).text = "Python"
    table.cell(1, 0).merge(table.cell(1, 1)).text = "Merged row"
    buf = io.BytesIO()
    doc.save(buf)
    text = extract_text("CV.DOCX", buf.getvalue())
    assert "Ali Khan" in text and "Python" in text
    assert text.count("Merged row") == 1


@pytest.mark.parametrize(
    ("name", "content", "status"),
    [
        ("old.doc", b"\xd0\xcf\x11\xe0anything", 415),
        ("fake.docx", b"%PDF-1.4 not a zip", 415),
        ("notes.txt", b"hello", 415),
        ("fake.pdf", b"just text", 415),
        ("empty.pdf", b"", 422),
        ("broken.docx", b"PK\x03\x04 not really a zip", 422),
    ],
)
def test_rejects_bad_files(name, content, status):
    with pytest.raises(ResumeValidationError) as err:
        extract_text(name, content)
    assert err.value.status_code == status


def test_rejects_scanned_pdf_with_no_text():
    with pytest.raises(ResumeValidationError) as err:
        extract_text("empty.pdf", (SAMPLES / "tests" / "empty.pdf").read_bytes())
    assert err.value.status_code == 422


def test_rejects_docx_zip_bomb():
    # Small on disk, huge when unpacked: must be refused before python-docx opens it.
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", b"0" * (MAX_DOCX_UNPACKED_SIZE + 1))
    content = buf.getvalue()
    assert len(content) < 1024 * 1024
    with pytest.raises(ResumeValidationError) as err:
        extract_text("bomb.docx", content)
    assert err.value.status_code == 413


def test_rejects_files_over_5_mb():
    with pytest.raises(ResumeValidationError) as err:
        extract_text("big.docx", make_docx("x") + b"0" * (5 * 1024 * 1024))
    assert err.value.status_code == 413
