from flask import Flask, abort
import os, sys
from weasyprint import HTML, CSS
import datetime

@app.route("/", methods=['POST']) # From preview webpage
def convert_html_string():
    # https://www.geeksforgeeks.org/python/json-load-in-python/
    
    html_text = request.get_data() # Uncritically trust the HTML code
    
    # make a file name here
    date_time_str = datetime.strptime(datetime.datetime.now(), "%Y-%m-%d-%H:%M:%S")
    random_extra = ''.join(random.choices(string.ascii_letters + string.digits, k=6))
    tracker_html = date_time_str + random_extra
    
    cwd = os.getcwd()
    PDF_output_path = cwd + "/PDFOutput/" + tracker_html + ".pdf"
    HTML(string=html_text).write_pdf(PDF_output_path, stylesheets=[CSS("styles.css"), CSS("ae_styles.css")])
    
    with open(PDF_output_path) as f:
        return f
    

if __name__ == "__main__":
    app.run(port=80, debug=True) # host='0.0.0.0' ?