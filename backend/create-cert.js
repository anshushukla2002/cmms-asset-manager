const forge = require('node-forge');
const fs = require('fs');
const path = require('path');

console.log("⚙️  Generating SSL Certificates using node-forge...");

try {
    // 1. Generate Keypair (This might take a second)
    const keys = forge.pki.rsa.generateKeyPair(2048);

    // 2. Create Certificate
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    
    // Set Validity (1 Year)
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);

    // Set Attributes (Your details)
    const attrs = [{
      name: 'commonName',
      value: '192.168.4.174' // Your IP Address
    }, {
      name: 'countryName',
      value: 'IN'
    }, {
      shortName: 'ST',
      value: 'Uttar Pradesh'
    }, {
      name: 'localityName',
      value: 'Kanpur'
    }, {
      name: 'organizationName',
      value: 'HL Agro CMMS'
    }, {
      shortName: 'OU',
      value: 'IT Department'
    }];

    cert.setSubject(attrs);
    cert.setIssuer(attrs);

    // 3. Sign the Certificate
    cert.sign(keys.privateKey);

    // 4. Convert to PEM format (Strings)
    const privateKeyPem = forge.pki.privateKeyToPem(keys.privateKey);
    const certPem = forge.pki.certificateToPem(cert);

    // 5. Save Files
    fs.writeFileSync(path.join(__dirname, 'key.pem'), privateKeyPem);
    fs.writeFileSync(path.join(__dirname, 'cert.pem'), certPem);

    console.log("✅ Success! Certificates created:");
    console.log("   - backend/key.pem");
    console.log("   - backend/cert.pem");
    console.log("🚀 You can now start the server with 'node server.js'");

} catch (err) {
    console.error("❌ Error generating certificates:", err);
}