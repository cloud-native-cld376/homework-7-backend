const express = require('express');
const { engine } = require('express-handlebars');
const multiparty = require('multiparty');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3002;

// Configure Handlebars with custom helpers
app.engine('hbs', engine({
    extname: '.hbs',
    defaultLayout: 'main',
    helpers: {
        eq: (a, b) => a === b
    }
}));
app.set('view engine', 'hbs');
app.set('views', './views');

// Serve static files
app.use(express.static('public'));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('Created uploads directory at:', uploadsDir);
}

// GET /register - Display the registration form
app.get('/register', (req, res) => {
    res.render('register');
});

// POST /register - Handle form submission
app.post('/register', (req, res) => {
    // Initialize multiparty form
    const form = new multiparty.Form();

    // Parse the incoming request
    form.parse(req, (err, fields, files) => {
        if (err) {
            console.log('Error parsing form:', err);
            return res.status(500).render('register', { 
                error: 'Error processing your registration. Please try again.' 
            });
        }

        // Extract form fields
        const fullName = fields.fullName ? fields.fullName[0] : '';
        const email = fields.email ? fields.email[0] : '';
        const courseTrack = fields.courseTrack ? fields.courseTrack[0] : '';

        // Validation: Check if user uploaded a file
        if (!files.profilePicture || files.profilePicture.length === 0 || !files.profilePicture[0].originalFilename) {
            return res.render('register', { 
                error: 'Please upload a profile picture.',
                fullName,
                email,
                courseTrack
            });
        }

        const uploadedFile = files.profilePicture[0];

        // Optional: Check if the file is an image
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!allowedTypes.includes(uploadedFile.headers['content-type'])) {
            return res.render('register', { 
                error: 'Please upload a valid image file (JPG, JPEG, or PNG).',
                fullName,
                email,
                courseTrack
            });
        }

        // File Handling: Move file from temp location to ./public/uploads
        const tempPath = uploadedFile.path;
        const originalFileName = uploadedFile.originalFilename;
        
        // Create a unique filename to avoid collisions
        const timestamp = Date.now();
        const newFileName = `${timestamp}-${originalFileName}`;
        const newPath = path.join(uploadsDir, newFileName);

        // Use fs.rename to move the file
        fs.rename(tempPath, newPath, (moveErr) => {
            if (moveErr) {
                console.error('Error moving file:', moveErr);
                // If rename fails (cross-device), try copy + delete
                fs.copyFile(tempPath, newPath, (copyErr) => {
                    if (copyErr) {
                        console.error('Error copying file:', copyErr);
                        return res.status(500).render('register', { 
                            error: 'Error saving your profile picture. Please try again.' 
                        });
                    }
                    // Delete the temp file after successful copy
                    fs.unlink(tempPath, () => {});
                    
                    // Render the profile page
                    res.render('profile', {
                        fullName,
                        email,
                        courseTrack,
                        profilePicture: `/uploads/${newFileName}`
                    });
                });
                return;
            }

            // Response: Render the profile.hbs view with user data
            res.render('profile', {
                fullName,
                email,
                courseTrack,
                profilePicture: `/uploads/${newFileName}`
            });
        });
    });
});

// Home route - redirect to register
app.get('/', (req, res) => {
    res.redirect('/register');
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Visit http://localhost:${PORT}/register to access the registration form`);
});
