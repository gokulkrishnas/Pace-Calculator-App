import os, sys
from weasyprint import HTML, CSS

def convertToPDF(tracker_html): #file name
    cwd = os.getcwd()
    HTML(cwd + "/HTMLInput/" + tracker_html + ".html").write_pdf(cwd + "/PDFOutput/" + tracker_html + ".pdf", stylesheets=[CSS("styles.css"), CSS("ae_styles.css")])

if __name__ == '__main__':
    html_name = sys.argv[1]
    convertToPDF(html_name)
