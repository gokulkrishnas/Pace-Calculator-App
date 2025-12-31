from flask import Flask, abort
import os
import json

app = Flask(__name__)

@app.route("/<page_name>", methods=['GET'])
def (page_name):
    try: #can also have a list of pages and check if in the list
        return render_template(page_name) # Render a different web page
        # redirect(url_for("change_page")) do when important and needs own func
    except Exception as e:
        abort(404)

@app.route("/", methods=['POST'])
def load_main_page():
    # https://www.geeksforgeeks.org/python/json-load-in-python/
    with open('pace_payload.json', 'r') as f:
    # Parsing the JSON file into a Python dictionary
        json_data = json.load(f)
    return render_template("pace_tracker_printing_page.html", data = json_data)

if __name__ == "__main__":
    app.run(port=80, debug=True) # host='0.0.0.0' ?
