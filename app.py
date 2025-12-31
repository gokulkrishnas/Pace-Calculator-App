from flask import Flask, abort
import os

app = Flask(__name__)

@app.route("/<page_name>", methods=['GET'])
def load_other_page(page_name):
    try: #can also have a list of pages and check if in the list
        return render_template(page_name) # Render a different web page
        # redirect(url_for("change_page")) do when important and needs own func
    except Exception as e:
        abort(404)

@app.route("/", methods=['GET'])
def load_home():
    return render_template("index.html")

if __name__ == "__main__":
    app.run(port=8080, debug=True) # host='0.0.0.0' ?
