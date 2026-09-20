import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable, KeepTogether
from reportlab.lib.colors import black, white

def generate_pdf(output_path):
    doc = SimpleDocTemplate(
        output_path,
        pagesize=letter,
        leftMargin=0.75 * inch,
        rightMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch
    )

    styles = getSampleStyleSheet()

    # Pure black typography with exact 16, 14, 12 pt hierarchy
    title_style = ParagraphStyle(
        'DocTitle',
        fontName='Helvetica-Bold',
        fontSize=16,
        leading=20,
        textColor=black,
        spaceAfter=4
    )

    h1_style = ParagraphStyle(
        'Heading1',
        fontName='Helvetica-Bold',
        fontSize=16,
        leading=20,
        textColor=black,
        spaceBefore=12,
        spaceAfter=5,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2',
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=black,
        spaceBefore=8,
        spaceAfter=3,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body',
        fontName='Helvetica',
        fontSize=12,
        leading=16,
        textColor=black,
        spaceAfter=5
    )

    bullet_style = ParagraphStyle(
        'Bullet',
        fontName='Helvetica',
        fontSize=12,
        leading=16,
        textColor=black,
        leftIndent=14,
        firstLineIndent=-10,
        spaceAfter=3
    )

    story = []

    # Title & Subtitle
    story.append(Paragraph("PROJECT SPECIFICATION: DIAGRAM AI", title_style))
    story.append(Paragraph("Technical and Product Documentation for AI Ingestion and System Overview", body_style))
    story.append(HRFlowable(width="100%", thickness=1, color=black, spaceBefore=4, spaceAfter=8))

    # Section 1
    story.append(Paragraph("1. Executive Summary", h1_style))
    story.append(Paragraph(
        "Diagram AI is a specialized web platform designed to automate system design, flowcharts, and technical architecture drafting. "
        "It converts natural language prompts, PRD/PDF specifications, and SQL schemas into live, 100% human-editable Draw.io (mxGraph) XML graphs. "
        "Unlike generative AI image models that produce non-editable static pixels, Diagram AI compiles code and prompts directly into structured vector XML rendered on an interactive Draw.io canvas.",
        body_style
    ))

    # Section 2
    story.append(Paragraph("2. The Problem Statement", h1_style))
    story.append(Paragraph(
        "Engineers, system architects, and students (such as Smart India Hackathon - SIH participants) face two core challenges:",
        body_style
    ))
    story.append(Paragraph(
        "• <b>Manual Tool Fatigue:</b> Drawing diagrams manually in Draw.io or Lucidchart requires tedious box alignment, arrow routing, and styling, consuming hours of valuable development time.",
        bullet_style
    ))
    story.append(Paragraph(
        "• <b>The AI Image Problem:</b> Image-generating AI tools (like DALL-E or Midjourney) create raster PNG/JPEG images. These contain illegible text, cannot be edited, cannot scale cleanly, and are prohibited or immediately flagged in official presentations and hackathons.",
        bullet_style
    ))

    # Section 3
    story.append(Paragraph("3. The Solution & Core Value", h1_style))
    story.append(Paragraph(
        "Diagram AI delivers native <b>Draw.io XML models</b> (&lt;mxGraphModel&gt;). "
        "The generated diagrams look completely human-crafted. Users can edit any text, drag boxes, re-route connectors, swap color themes, and export directly as .drawio, XML, PNG, or SVG without leaving the application.",
        body_style
    ))

    # Section 4
    story.append(Paragraph("4. Technical Architecture & Working Flow", h1_style))
    story.append(Paragraph("The system is divided into three functional stages:", body_style))
    
    story.append(Paragraph("A. Input & Context Processing", h2_style))
    story.append(Paragraph("• <b>Prompt Engineering:</b> Transforms user instructions into exact mxGraph geometric topologies with coordinate calculations.", bullet_style))
    story.append(Paragraph("• <b>Document Ingestion Parser:</b> Extracts structured data, relationships, and actors from uploaded PDF, DOCX, and Markdown documents.", bullet_style))

    story.append(Paragraph("B. Multi-LLM Orchestration Layer", h2_style))
    story.append(Paragraph("• <b>Cloud AI Models:</b> Supports Groq, Google Gemini, OpenRouter, OpenAI, and Anthropic Claude.", bullet_style))
    story.append(Paragraph("• <b>Local & Private Models:</b> Full offline compatibility with LM Studio and Ollama for zero data-leak enterprise privacy.", bullet_style))

    story.append(Paragraph("C. XML Validation & Canvas Synchronization", h2_style))
    story.append(Paragraph("• <b>Auto-Repair Engine:</b> Verifies XML syntax, unescaped characters, closing tags, and cell hierarchies before rendering.", bullet_style))
    story.append(Paragraph("• <b>Bidirectional PostMessage Bridge:</b> Streams sanitized XML into the embedded diagrams.net iframe with real-time autosave tracking.", bullet_style))

    # Section 5
    story.append(Paragraph("5. Key Features & Supported Workflows", h1_style))
    story.append(Paragraph("• <b>Prompt to Architecture:</b> Generates cloud infrastructures (AWS, GCP, Azure), microservices, and system design flows from simple prompts.", bullet_style))
    story.append(Paragraph("• <b>SQL Schema to ERD:</b> Converts SQL CREATE TABLE scripts into normalized Entity-Relationship database diagrams.", bullet_style))
    story.append(Paragraph("• <b>PDF / PRD Summarizer:</b> Converts documentation and specs into logical process flowcharts in one click.", bullet_style))
    story.append(Paragraph("• <b>Antigravity Assistant Interface:</b> Clean developer IDE dark interface, markdown formatting, artifact execution blocks, and command palette (Ctrl+K).", bullet_style))
    story.append(Paragraph("• <b>One-Click Color Palettes:</b> Instant styling with presets such as Ocean, Emerald, Monochrome, and Cyberpunk.", bullet_style))
    story.append(Paragraph("• <b>Cloud Vault & Local History:</b> Firestore-backed cloud diagram storage and local undo/redo snapshot stack.", bullet_style))

    # Section 6
    story.append(Paragraph("6. Security & Multi-Account Isolation", h1_style))
    story.append(Paragraph("• <b>Firestore 24-Hour Single-Use Free Trial:</b> Enforced via cloud Firestore records under 'trials/{email}'. Once 24 hours expire from first login, the trial is permanently locked across all devices.", bullet_style))
    story.append(Paragraph("• <b>Subscription Isolation:</b> Plans are strictly tied to authenticated Google UID and email, eliminating cross-account plan leakage on shared devices.", bullet_style))

    # Section 7
    story.append(Paragraph("7. Target Users & Real-World Use Cases", h1_style))
    story.append(Paragraph("• <b>Hackathon & SIH Participants:</b> Create pitch-perfect architecture diagrams without wasting coding hours.", bullet_style))
    story.append(Paragraph("• <b>Software Engineers & Tech Leads:</b> Rapidly build RFCs, ADRs, and microservice documentation.", bullet_style))
    story.append(Paragraph("• <b>Students & Academics:</b> Generate clear data structures, flowcharts, and research diagrams.", bullet_style))
    story.append(Paragraph("• <b>DevOps Engineers:</b> Map CI/CD pipelines, Kubernetes clusters, and VPC architectures.", bullet_style))

    # Section 8
    story.append(Paragraph("8. Commercial Model & Pricing Tiers", h1_style))
    story.append(Paragraph("• <b>Free Trial:</b> Full 24-hour access with own Groq API key (Groq only).", bullet_style))
    story.append(Paragraph("• <b>Basic Plan (Rs 79/mo):</b> Unlimited cloud models (OpenRouter, Google Gemini, OpenAI), diagram export, and cloud saving.", bullet_style))
    story.append(Paragraph("• <b>Engineer Plan (Rs 99/mo):</b> Unlocks Local LLM integration (LM Studio, Ollama) for private offline execution.", bullet_style))
    story.append(Paragraph("• <b>Premium Plan (Rs 199/mo):</b> Unlocks full PDF/PRD Document AI Summarizer and priority support.", bullet_style))

    doc.build(story)
    print("PDF generated successfully at:", output_path)

if __name__ == "__main__":
    out_file = os.path.join(os.getcwd(), "Diagram_AI_Project_Documentation.pdf")
    generate_pdf(out_file)
