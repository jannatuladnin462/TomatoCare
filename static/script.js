// ======================================
// TOMATOCARE - DISEASE PREDICTION
// ======================================

const predictionForm = document.getElementById("predictionForm");
const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const modelSelect = document.getElementById("modelSelect");
const predictButton = document.getElementById("predictButton");

const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");

const emptyResult = document.getElementById("emptyResult");
const predictionResult = document.getElementById("predictionResult");

const diseaseName = document.getElementById("diseaseName");
const confidenceScore = document.getElementById("confidenceScore");
const usedModel = document.getElementById("usedModel");
const probabilityChart = document.getElementById("probabilityChart");

// Multi-model elements
const multiModelResult = document.getElementById("multiModelResult");
const multiModelCards = document.getElementById("multiModelCards");
const modelAgreement = document.getElementById("modelAgreement");

let previewURL = null;


// ======================================
// RESET RESULT
// ======================================


function resetResult() {

    updateChatContext(null);

    updateHistoryPrediction(null);

    document.getElementById("diseaseInfoSection").hidden = true;

    predictionResult.hidden = true;
    multiModelResult.hidden = true;
    modelAgreement.hidden = true;

    emptyResult.hidden = false;
    errorMessage.hidden = true;

    probabilityChart.innerHTML = "";
    multiModelCards.innerHTML = "";
    modelAgreement.innerHTML = "";

}



// ======================================
// UPDATE BUTTON
// ======================================

function updateButton() {

    predictButton.textContent =
        modelSelect.value === "all"
            ? "Analyze with All Models"
            : "Detect Disease";

}


// ======================================
// IMAGE PREVIEW
// ======================================

imageInput.addEventListener("change", function () {

    const file = imageInput.files[0];

    resetResult();

    if (previewURL) {

        URL.revokeObjectURL(previewURL);
        previewURL = null;

    }

    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");

    if (!file) {
        return;
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png"
    ];

    if (!allowedTypes.includes(file.type)) {

        showError(
            "Please upload a JPG, JPEG or PNG image."
        );

        imageInput.value = "";
        return;

    }

    if (file.size > 9 * 1024 * 1024) {

        showError(
            "Image size must be below 9 MB."
        );

        imageInput.value = "";
        return;

    }

    previewURL = URL.createObjectURL(file);

    imagePreview.src = previewURL;
    imagePreview.hidden = false;

});


// ======================================
// MODEL SELECTION
// ======================================

modelSelect.addEventListener("change", function () {

    resetResult();
    updateButton();

});


// ======================================
// ERROR MESSAGE
// ======================================

function showError(message) {

    errorMessage.textContent = message;
    errorMessage.hidden = false;

}


// ======================================
// SUBMIT PREDICTION
// ======================================

predictionForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    resetResult();

    const file = tomatoDetectionMode === "camera"
        ? tomatoCameraFile
        : imageInput.files[0];

    if (!file) {

        showError(
            tomatoDetectionMode === "camera"
                ? "Please capture a tomato leaf image first."
                : "Please select a tomato leaf image."
        );

        return;

    }

    if (file.size > 9 * 1024 * 1024) {
        showError("Image size must be below 9 MB.");
        return;
    }

    const selectedModel = modelSelect.value;
    const isMultiModel = selectedModel === "all";

    const formData = new FormData();

    formData.append("image", file);
    formData.append("model", selectedModel);

    const endpoint = isMultiModel
        ? "/predict-all"
        : "/predict";

    loadingMessage.hidden = false;

    predictButton.disabled = true;
    imageInput.disabled = true;
    modelSelect.disabled = true;
    const cameraControls = Array.from(document.querySelectorAll("#uploadModeBtn, #cameraModeBtn, #cameraSection button"));
    const previousDisabled = cameraControls.map(button => button.disabled);
    cameraControls.forEach(button => button.disabled = true);

    predictButton.textContent = isMultiModel
        ? "Analyzing with 3 Models..."
        : "Analyzing...";

    try {

        const response = await fetch(endpoint, {

            method: "POST",
            body: formData

        });

        // Prevent HTML response from being parsed as JSON
        const contentType =
            response.headers.get("content-type") || "";

        if (!contentType.includes("application/json")) {

            throw new Error(
                "Server error (" + response.status +
                "). Please check the PyCharm terminal."
            );

        }

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Prediction failed."
            );

        }

        if (isMultiModel) {

            displayMultiModelPrediction(data);

        } else {

            displayPrediction(data);


        }
        reportImage = formData.get("image");

    } catch (error) {

        showError(
            error.message ||
            "Unable to connect to the server."
        );

    } finally {

        loadingMessage.hidden = true;

        predictButton.disabled = false;
        imageInput.disabled = false;
        modelSelect.disabled = false;
        cameraControls.forEach((button, i) => button.disabled = previousDisabled[i]);

        updateButton();

    }

});


// ======================================
// INDIVIDUAL PREDICTION RESULT
// ======================================


function displayPrediction(data) {

    emptyResult.hidden = true;
    multiModelResult.hidden = true;
    predictionResult.hidden = false;

    diseaseName.textContent = data.disease;

    confidenceScore.textContent =
        Number(data.confidence).toFixed(2) + "%";

    usedModel.textContent = data.model;

    displayProbabilities(data.probabilities);
    displayDiseaseInformation(data);
    updateChatContext(data.disease);

    updateHistoryPrediction(data);

}



// ======================================
// PROBABILITY BAR CHART
// ======================================

function displayProbabilities(probabilities) {

    probabilityChart.innerHTML = "";

    const sortedProbabilities =
        Object.entries(probabilities).sort(
            (a, b) => b[1] - a[1]
        );

    sortedProbabilities.forEach(function ([label, value]) {

        const row = document.createElement("div");

        row.className = "probability-row";

        const labelContainer =
            document.createElement("div");

        labelContainer.className =
            "probability-label";

        const diseaseLabel =
            document.createElement("span");

        diseaseLabel.textContent = label;

        const percentage =
            document.createElement("span");

        percentage.textContent =
            Number(value).toFixed(2) + "%";

        labelContainer.appendChild(diseaseLabel);
        labelContainer.appendChild(percentage);

        const track =
            document.createElement("div");

        track.className = "probability-track";

        const fill =
            document.createElement("div");

        fill.className = "probability-fill";

        fill.style.width =
            Math.max(
                0,
                Math.min(100, Number(value))
            ) + "%";

        track.appendChild(fill);

        row.appendChild(labelContainer);
        row.appendChild(track);

        probabilityChart.appendChild(row);

    });

}


// ======================================
// MULTI-MODEL PREDICTION
// ======================================

function displayMultiModelPrediction(data) {

    const results = data.results;

    if (!Array.isArray(results) || results.length !== 3) {

        throw new Error(
            "Invalid multi-model results."
        );

    }

    const sortedResults = [...results].sort(
        (a, b) =>
            Number(b.confidence) -
            Number(a.confidence)
    );

    emptyResult.hidden = true;
    predictionResult.hidden = true;
    multiModelResult.hidden = false;

    multiModelCards.innerHTML = "";

    const highestConfidence =
        Number(sortedResults[0].confidence);

    sortedResults.forEach(function (result) {

        const confidence =
            Number(result.confidence);

        const isHighest =
            confidence === highestConfidence;

        const isRecommended =
            result.model === "EfficientNetB0";

        const card =
            document.createElement("div");

        card.className = "multi-result-card";

        if (isHighest) {

            card.classList.add(
                "highest-confidence"
            );

        }

        if (isRecommended) {

            card.classList.add(
                "recommended-model"
            );

        }

        card.innerHTML = `

            <div class="model-badges">

                ${isHighest
                    ? `<span class="highest-badge">
                        Highest Confidence
                       </span>`
                    : ""}

                ${isRecommended
                    ? `<span class="recommended-badge">
                        ★ Recommended Model
                       </span>`
                    : ""}

            </div>

            <h3 class="multi-model-name"></h3>

            <p class="multi-disease-name"></p>

            <h2 class="multi-confidence"></h2>

            <div class="multi-confidence-track">

                <div class="multi-confidence-fill">
                </div>

            </div>

            <p class="multi-confidence-label">
                Confidence Score
            </p>

        `;

        card.querySelector(
            ".multi-model-name"
        ).textContent = result.model;

        card.querySelector(
            ".multi-disease-name"
        ).textContent = result.disease;

        card.querySelector(
            ".multi-confidence"
        ).textContent = confidence.toFixed(2) + "%";

        card.querySelector(
            ".multi-confidence-fill"
        ).style.width =
            Math.max(0, Math.min(100, confidence)) + "%";

        multiModelCards.appendChild(card);

    });

    displayModelAgreement(sortedResults);

    displayMultiModelDiseaseInformation(sortedResults);
    updateHistoryPrediction(sortedResults);

}


// ======================================
// MODEL AGREEMENT ANALYSIS
// ======================================

function displayModelAgreement(results) {

    const votes = {};

    results.forEach(function (result) {

        votes[result.disease] =
            (votes[result.disease] || 0) + 1;

    });

    const rankedVotes =
        Object.entries(votes).sort(
            (a, b) => b[1] - a[1]
        );

    const consensusDisease = rankedVotes[0][0];
    const agreementCount = rankedVotes[0][1];

    let agreementTitle;
    let agreementDescription;
    let agreementClass;
    let agreementIcon;

    if (agreementCount === 3) {

        agreementTitle = "3/3 Models Agree";

        agreementDescription =
            "All three models predicted " +
            consensusDisease + ".";

        agreementClass = "full-agreement";
        agreementIcon = "✓";

    } else if (agreementCount === 2) {

        agreementTitle = "2/3 Models Agree";

        agreementDescription =
            "The majority prediction is " +
            consensusDisease +
            ". One model predicted a different class.";

        agreementClass = "partial-agreement";
        agreementIcon = "⚠";

    } else {

        agreementTitle = "No Model Consensus";

        agreementDescription =
            "All three models predicted different classes. " +
            "Further examination is recommended.";

        agreementClass = "no-agreement";
        agreementIcon = "!";

    }

    modelAgreement.className =
        "agreement-card " + agreementClass;

    modelAgreement.innerHTML = `
        <div class="agreement-icon"></div>
        <h3></h3>
        <p></p>
    `;

    modelAgreement.querySelector(
        ".agreement-icon"
    ).textContent = agreementIcon;

    modelAgreement.querySelector(
        "h3"
    ).textContent = agreementTitle;

    modelAgreement.querySelector(
        "p"
    ).textContent = agreementDescription;

    modelAgreement.hidden = false;

}

updateButton();

/* =================================
   LIVE CAMERA DETECTION
================================= */

let tomatoCameraStream = null;
let tomatoCameraFile = null;
let tomatoDetectionMode = "upload";

document.addEventListener("DOMContentLoaded", function () {

    const uploadModeBtn = document.getElementById("uploadModeBtn");
    const cameraModeBtn = document.getElementById("cameraModeBtn");

    const uploadSection = document.getElementById("uploadSection");
    const cameraSection = document.getElementById("cameraSection");

    const cameraVideo = document.getElementById("cameraVideo");
    const cameraCanvas = document.getElementById("cameraCanvas");
    const capturedImage = document.getElementById("capturedImage");

    const startCameraBtn = document.getElementById("startCameraBtn");
    const captureBtn = document.getElementById("captureBtn");
    const retakeBtn = document.getElementById("retakeBtn");
    const stopCameraBtn = document.getElementById("stopCameraBtn");

    const cameraStatus = document.getElementById("cameraStatus");

    let cameraRequestId = 0;

    // Keep visibility consistent even when CSS overrides display.
    function setSectionVisible(section, visible) {
        section.hidden = !visible;
        if (visible) {
            section.style.removeProperty("display");
            if (getComputedStyle(section).display === "none") {
                section.style.setProperty("display", "block", "important");
            }
        } else {
            section.style.setProperty("display", "none", "important");
        }
    }

    setSectionVisible(uploadSection, true);
    setSectionVisible(cameraSection, false);
    imageInput.required = false;

    // Stop camera stream
    function stopTomatoCamera() {

        cameraRequestId++;

        if (tomatoCameraStream) {

            tomatoCameraStream.getTracks().forEach(track => {
                track.stop();
            });

            tomatoCameraStream = null;
        }

        cameraVideo.srcObject = null;
        captureBtn.disabled = true;
        startCameraBtn.disabled = false;
    }

    // Reset captured image
    function resetCapture() {

        tomatoCameraFile = null;

        capturedImage.hidden = true;
        capturedImage.removeAttribute("src");

        cameraVideo.hidden = false;
        retakeBtn.hidden = true;
        captureBtn.hidden = false;
    }

    // Switch to Upload Image
    uploadModeBtn.addEventListener("click", function () {

        tomatoDetectionMode = "upload";

        uploadModeBtn.classList.add("active");
        cameraModeBtn.classList.remove("active");

        stopTomatoCamera();
        resetCapture();

        resetResult();
        setSectionVisible(uploadSection, true);
        setSectionVisible(cameraSection, false);

        cameraStatus.textContent = "";
    });

    // Switch to Live Camera
    cameraModeBtn.addEventListener("click", function () {

        tomatoDetectionMode = "camera";

        cameraModeBtn.classList.add("active");
        uploadModeBtn.classList.remove("active");

        resetResult();
        setSectionVisible(uploadSection, false);
        setSectionVisible(cameraSection, true);

        cameraStatus.textContent =
            "Click Start Camera to activate your camera.";
    });

    // Start camera
    async function startTomatoCamera() {

        stopTomatoCamera();
        resetCapture();
        resetResult();

        const requestId = cameraRequestId;

        startCameraBtn.disabled = true;

        cameraStatus.textContent =
            "Starting camera...";

        try {

            if (!navigator.mediaDevices ||
                !navigator.mediaDevices.getUserMedia) {

                throw new Error(
                    "Camera access is not supported in this browser."
                );
            }

            const stream =
                await navigator.mediaDevices.getUserMedia({

                    video: {
                        facingMode: {
                            ideal: "environment"
                        },
                        width: {
                            ideal: 1280
                        },
                        height: {
                            ideal: 720
                        }
                    },

                    audio: false
                });

            if (requestId !== cameraRequestId ||
                tomatoDetectionMode !== "camera") {

                stream.getTracks().forEach(track => track.stop());
                return;
            }

            tomatoCameraStream = stream;

            cameraVideo.srcObject = stream;

            await cameraVideo.play();

            if (requestId !== cameraRequestId) {
                return;
            }

            captureBtn.disabled = false;

            cameraStatus.textContent =
                "Camera ready. Position the tomato leaf clearly.";

        } catch (error) {

            if (requestId !== cameraRequestId) {
                return;
            }

            stopTomatoCamera();

            cameraStatus.textContent =
                "Unable to access camera: " + error.message;

            console.error(error);
        }
    }

    startCameraBtn.addEventListener(
        "click",
        startTomatoCamera
    );

    // Capture image
    captureBtn.addEventListener("click", function () {

        if (!tomatoCameraStream ||
            !cameraVideo.videoWidth ||
            !cameraVideo.videoHeight) {

            cameraStatus.textContent =
                "Please start the camera first.";

            return;
        }

        captureBtn.disabled = true;

        cameraCanvas.width = cameraVideo.videoWidth;
        cameraCanvas.height = cameraVideo.videoHeight;

        const context = cameraCanvas.getContext("2d");

        context.drawImage(
            cameraVideo,
            0,
            0,
            cameraCanvas.width,
            cameraCanvas.height
        );

        const imageData =
            cameraCanvas.toDataURL("image/jpeg", 0.95);

        const requestId = cameraRequestId;

        cameraCanvas.toBlob(function (blob) {

            if (requestId !== cameraRequestId ||
                tomatoDetectionMode !== "camera") {
                return;
            }

            if (!blob) {

                cameraStatus.textContent =
                    "Failed to capture image. Please try again.";

                captureBtn.disabled = false;
                return;
            }

            tomatoCameraFile = new File(
                [blob],
                "tomato_camera_capture.jpg",
                {
                    type: "image/jpeg"
                }
            );

            resetResult();
            capturedImage.src = imageData;
            capturedImage.hidden = false;

            cameraVideo.hidden = true;

            stopTomatoCamera();

            captureBtn.hidden = true;
            retakeBtn.hidden = false;

            cameraStatus.textContent =
                "Image captured successfully!";

        }, "image/jpeg", 0.95);
    });

    // Retake image
    retakeBtn.addEventListener("click", function () {

        startTomatoCamera();
    });

    // Stop camera
    stopCameraBtn.addEventListener("click", function () {

        stopTomatoCamera();

        cameraStatus.textContent =
            "Camera stopped.";
    });

    // Release camera when leaving page
    window.addEventListener("pagehide", function () {

        stopTomatoCamera();
    });

});

// ======================================
// DISEASE INFORMATION
// ======================================

function displayDiseaseInformation(data) {

    const section = document.getElementById(
        "diseaseInfoSection"
    );

    const info = data.disease_info;

    if (!info || Object.keys(info).length === 0) {
        section.hidden = true;
        return;
    }

    document.getElementById(
        "infoDiseaseName"
    ).textContent = data.disease;

    document.getElementById(
        "infoDescription"
    ).textContent = info.description;

    document.getElementById(
        "infoCauses"
    ).textContent = info.causes;

    displayInformationList(
        "infoSymptoms",
        info.symptoms
    );

    displayInformationList(
        "infoPrevention",
        info.prevention
    );

    displayInformationList(
        "infoRecommendations",
        info.recommendations
    );

    section.hidden = false;
}


// Display information as a list
function displayInformationList(elementId, items) {

    const list = document.getElementById(elementId);

    list.innerHTML = "";

    (items || []).forEach(function (item) {

        const li = document.createElement("li");

        li.textContent = item;

        list.appendChild(li);

    });
}

// ======================================
// MULTI-MODEL DISEASE INFORMATION
// ======================================

function displayMultiModelDiseaseInformation(results) {

    const votes = {};

    results.forEach(function (result) {
        votes[result.disease] =
            (votes[result.disease] || 0) + 1;
    });

    const rankedVotes = Object.entries(votes).sort(
        (a, b) => b[1] - a[1]
    );

    const consensusDisease = rankedVotes[0][0];
    const agreementCount = rankedVotes[0][1];

    const section = document.getElementById(
        "diseaseInfoSection"
    );

    if (agreementCount < 2) {
    section.hidden = true;
    updateChatContext(null);
    return;
}

    const selectedResult = results.find(
        result => result.disease === consensusDisease
    );

    displayDiseaseInformation(selectedResult);
    updateChatContext(consensusDisease);

    document.getElementById(
        "infoDiseaseName"
    ).textContent =
        consensusDisease + " (" +
        agreementCount + "/3 Models Agree)";
}

// ======================================
// AGRICULTURAL CHATBOT
// ======================================

const chatToggle = document.getElementById("chatToggle");
const chatWindow = document.getElementById("chatWindow");
const closeChat = document.getElementById("closeChat");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const chatContext = document.getElementById("chatContext");
const sendChat = document.getElementById("sendChat");

let currentDiseaseContext = null;
let chatBusy = false;


// Open and close chatbot
chatToggle.addEventListener("click", function () {
    chatWindow.hidden = !chatWindow.hidden;
});

closeChat.addEventListener("click", function () {
    chatWindow.hidden = true;
});


// Update prediction context
function updateChatContext(disease) {

    currentDiseaseContext = disease || null;

    chatContext.textContent = disease
        ? "Current prediction: " + disease
        : "No prediction selected";
}


// Display chat message
function addChatMessage(message, type) {

    const messageBox = document.createElement("div");

    messageBox.className =
        type === "user"
            ? "user-message"
            : "bot-message";

    messageBox.textContent = message;

    chatMessages.appendChild(messageBox);

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

    return messageBox;
}


// Send question to Flask backend
async function sendChatMessage(message) {

    message = message.trim();

    if (!message || chatBusy) {
        return;
    }

    chatBusy = true;

    addChatMessage(message, "user");

    chatInput.value = "";
    sendChat.disabled = true;

    const loading = addChatMessage(
        "Thinking...", "bot"
    );

    try {

        const response = await fetch("/chatbot", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: message,
                context: currentDiseaseContext
            })

        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to get response."
            );
        }

        loading.textContent = data.reply;

    } catch (error) {

        loading.textContent =
            "Sorry, unable to get a response. " +
            "Please try again.";

        console.error(error);

    } finally {

        chatBusy = false;
        sendChat.disabled = false;

        chatMessages.scrollTop =
            chatMessages.scrollHeight;

    }
}


// Submit typed question
chatForm.addEventListener("submit", function (event) {

    event.preventDefault();

    sendChatMessage(chatInput.value);

});


// Quick question buttons
document.querySelectorAll(
    ".quick-questions button"
).forEach(function (button) {

    button.addEventListener("click", function () {

        sendChatMessage(button.dataset.question);

    });

});

// ======================================
// PLANT HEALTH HISTORY
// ======================================

const historyForm = document.getElementById("historyForm");
const plantId = document.getElementById("plantId");
const historyPrediction = document.getElementById("historyPrediction");
const saveHistoryBtn = document.getElementById("saveHistoryBtn");
const historyMessage = document.getElementById("historyMessage");
const historyTableBody = document.getElementById("historyTableBody");
const searchPlantId = document.getElementById("searchPlantId");
const searchHistoryBtn = document.getElementById("searchHistoryBtn");
const showAllHistoryBtn = document.getElementById("showAllHistoryBtn");

let currentHistoryPrediction = null;
let historySaving = false;


// Update current prediction

function updateHistoryPrediction(data) {

    currentHistoryPrediction = data || null;

    updateReportPrediction(data);

    historyMessage.textContent = "";

    if (!data) {

        historyPrediction.textContent =
            "No prediction available. Please detect a leaf first.";

        saveHistoryBtn.disabled = true;

        return;
    }

    // Compare All Models
    if (Array.isArray(data)) {

        historyPrediction.textContent =
            "Latest prediction: Compare All Models";

        data.forEach(function (result) {

            const line = document.createElement("div");

            line.style.marginTop = "8px";

            line.textContent =
                result.model + " | " +
                result.disease + " | " +
                Number(result.confidence).toFixed(2) + "%";

            historyPrediction.appendChild(line);

        });

        saveHistoryBtn.disabled = historySaving;

        return;
    }

    // Single Model
    historyPrediction.textContent =
        "Latest prediction: " +
        data.disease + " | " +
        Number(data.confidence).toFixed(2) + "% | " +
        data.model;

    saveHistoryBtn.disabled = historySaving;

}



// Save detection record
historyForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (!currentHistoryPrediction || historySaving) {
        return;
    }

    const id = plantId.value.trim().toUpperCase();

    if (!id) {

        historyMessage.textContent =
            "Please enter a Plant ID.";

        historyMessage.style.color = "#b53d35";

        return;
    }

    const prediction = currentHistoryPrediction;

    historySaving = true;
    saveHistoryBtn.disabled = true;

    try {


const isMultiModel = Array.isArray(prediction);

const endpoint = isMultiModel
    ? "/history/save-all"
    : "/history/save";

const payload = isMultiModel
    ? {
        plant_id: id,
        results: prediction
    }
    : {
        plant_id: id,
        disease: prediction.disease,
        confidence: prediction.confidence,
        model: prediction.model
    };

const response = await fetch(endpoint, {

    method: "POST",

    headers: {
        "Content-Type": "application/json"
    },

    body: JSON.stringify(payload)

});


        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to save record.");
        }

        historyMessage.textContent = data.message;
        historyMessage.style.color = "#26743f";

        searchPlantId.value = "";

        await loadHistory();

    } catch (error) {

        historyMessage.textContent = error.message;
        historyMessage.style.color = "#b53d35";

    } finally {

        historySaving = false;
        saveHistoryBtn.disabled = !currentHistoryPrediction;

    }

});


// Load detection history
async function loadHistory(filter = "") {

    try {

        const response = await fetch(
            "/history?plant_id=" +
            encodeURIComponent(filter)
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load history.");
        }

        displayHistory(data.records);

    } catch (error) {

        historyTableBody.innerHTML =
            '<tr><td colspan="6">' +
            'Unable to load detection history.' +
            '</td></tr>';

        console.error(error);

    }

}


// Display records in table
function displayHistory(records) {

    historyTableBody.innerHTML = "";

    if (!records.length) {

        historyTableBody.innerHTML =
            '<tr><td colspan="6">' +
            'No detection records found.' +
            '</td></tr>';

        return;
    }

    records.forEach(function (record) {

        const row = document.createElement("tr");

        const values = [

            record.plant_id,
            record.detection_date,
            record.disease,
            Number(record.confidence).toFixed(2) + "%",
            record.model

        ];

        values.forEach(function (value) {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);

        });

        const actionCell = document.createElement("td");

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.className = "history-delete-btn";

        deleteButton.addEventListener("click", function () {

            deleteHistory(record.id);

        });

        actionCell.appendChild(deleteButton);

        row.appendChild(actionCell);

        historyTableBody.appendChild(row);

    });

}


// Delete record
async function deleteHistory(recordId) {

    const confirmed = confirm(
        "Are you sure you want to delete this record?"
    );

    if (!confirmed) {
        return;
    }

    try {

        const response = await fetch(
            "/history/delete/" + recordId,
            {
                method: "DELETE"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to delete record.");
        }

        await loadHistory(
            searchPlantId.value.trim().toUpperCase()
        );

    } catch (error) {

        alert(error.message);

    }

}


// Search by Plant ID
searchHistoryBtn.addEventListener("click", function () {

    loadHistory(
        searchPlantId.value.trim().toUpperCase()
    );

});


// Show all records
showAllHistoryBtn.addEventListener("click", function () {

    searchPlantId.value = "";

    loadHistory();

});


// Load history when website opens
loadHistory();

// ==========================================
// PDF REPORT GENERATION
// ==========================================

const pdfReportSection =
    document.getElementById("pdfReportSection");

const downloadReportBtn =
    document.getElementById("downloadReportBtn");

const reportMessage =
    document.getElementById("reportMessage");

let reportImage = null;


// Show or hide PDF report button
function updateReportPrediction(data) {

    pdfReportSection.hidden = !data;

    reportMessage.textContent = "";

    if (!data) {
        reportImage = null;
    }
}


// Download PDF report
downloadReportBtn.addEventListener(
    "click",
    async function () {

        if (!currentHistoryPrediction) {
            return;
        }

        downloadReportBtn.disabled = true;

        downloadReportBtn.textContent =
            "Generating Report...";

        reportMessage.textContent = "";

        try {

            const formData = new FormData();

            formData.append(
                "results",
                JSON.stringify(currentHistoryPrediction)
            );

            formData.append(
                "plant_id",
                document.getElementById("plantId").value.trim()
            );

            if (reportImage) {

                formData.append(
                    "image",
                    reportImage,
                    "tomato_leaf.jpg"
                );

            }

            const response = await fetch(
                "/report/prediction",
                {
                    method: "POST",
                    body: formData
                }
            );

            if (!response.ok) {

                const errorData = await response.json();

                throw new Error(
                    errorData.error ||
                    "Unable to generate report."
                );

            }

            const blob = await response.blob();

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;

            link.download =
                "TomatoCare_Detection_Report.pdf";

            document.body.appendChild(link);

            link.click();

            link.remove();

            setTimeout(function () {
                URL.revokeObjectURL(url);
            }, 1000);

            reportMessage.textContent =
                "PDF report downloaded successfully.";

            reportMessage.style.color = "#26743f";

        } catch (error) {

            reportMessage.textContent = error.message;

            reportMessage.style.color = "#b53d35";

        } finally {

            downloadReportBtn.disabled = false;

            downloadReportBtn.textContent =
                "Download PDF Report";

        }

    }
);