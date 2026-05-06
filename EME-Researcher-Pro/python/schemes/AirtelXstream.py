import json
import base64

# Load the original JSON payload captured from the browser
payload = loadBody("json")

# Replace the placeholder/original challenge with the one from our CDM
# getChallenge('list') returns the binary challenge as a list of integers
payload['drm_info'] = getChallenge('list')

# Perform the license request
# We use the captured licUrl and licHeaders
response = await corsFetch(licUrl, "POST", licHeaders, payload, "blob")

try:
    # Try to decode as utf-8 to see if it's a JSON string
    decoded_res = response.decode('utf-8')
    res_json = json.loads(decoded_res)
    if 'license' in res_json:
        licence = base64.b64decode(res_json['license'])
    elif 'widevine_license' in res_json:
        licence = base64.b64decode(res_json['widevine_license'])
    else:
        licence = response
except:
    # If decoding or JSON parsing fails, assume it's raw binary license
    licence = response

# The 'licence' variable will be picked up by after.py for decryption
