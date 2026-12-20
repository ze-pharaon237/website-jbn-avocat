<?php
/**
 * JBN CONSEILS — envoi du formulaire de contact par courriel.
 *
 * L'adresse de réception est lue dans data/cabinet.json :
 *   "email_formulaire" si renseigné, sinon "email".
 * Rien d'autre à configurer. Nécessite PHP 7.4+ avec la fonction mail()
 * (disponible sur les hébergements mutualisés OVH).
 */
declare(strict_types=1);

$attendJson = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function repondre(bool $ok, string $message, int $code = 200): void
{
    global $attendJson;
    http_response_code($code);
    if ($attendJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
    } else {
        // Visiteur sans JavaScript : petite page de confirmation
        header('Content-Type: text/html; charset=utf-8');
        $m = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
        echo "<!DOCTYPE html><html lang=\"fr\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
           . "<title>Contact</title><link rel=\"stylesheet\" href=\"css/style.css\">"
           . "<body><main class=\"wrap section\"><p class=\"surtitre\">Contact</p>"
           . "<p class=\"titre-section\" style=\"margin:16px 0 32px\">{$m}</p>"
           . "<a class=\"btn btn--plein\" href=\"index.html#contact\">Retour au site</a></main></body></html>";
    }
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    repondre(false, 'Méthode non autorisée.', 405);
}

// --- Configuration depuis data/cabinet.json
$config = json_decode((string) @file_get_contents(__DIR__ . '/data/cabinet.json'), true) ?: [];
$destinataire = trim((string) ($config['email_formulaire'] ?? '')) ?: trim((string) ($config['email'] ?? ''));
$cabinet = (string) ($config['nom_cabinet'] ?? 'Site');

// --- Anti-robots : champ piège rempli, ou formulaire envoyé en moins de 3 secondes
$t = (int) ($_POST['t'] ?? 0);
if (!empty($_POST['site_web']) || ($t > 0 && (microtime(true) * 1000 - $t) < 3000)) {
    repondre(true, 'Merci, votre message a bien été envoyé.');
}

// --- Lecture et vérification des champs
$propre = static fn($v) => trim(str_replace(["\r", "\n", "\0"], ' ', strip_tags((string) $v)));
$nom = $propre($_POST['nom'] ?? '');
$email = trim((string) ($_POST['email'] ?? ''));
$message = trim(strip_tags((string) ($_POST['message'] ?? '')));
$consentement = !empty($_POST['consentement']);

$len = static fn(string $s) => function_exists('mb_strlen') ? mb_strlen($s) : strlen($s);
if ($len($nom) < 2 || $len($nom) > 100) repondre(false, 'Merci d’indiquer votre nom.', 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) repondre(false, 'L’adresse courriel semble invalide.', 422);
if ($len($message) < 10 || $len($message) > 5000) repondre(false, 'Merci de préciser votre demande (10 caractères minimum).', 422);
if (!$consentement) repondre(false, 'Merci d’accepter le traitement de vos données.', 422);
if (!filter_var($destinataire, FILTER_VALIDATE_EMAIL)) {
    repondre(false, 'Le formulaire n’est pas encore configuré.', 500);
}

// --- Composition du courriel
$hote = preg_replace('/[^a-z0-9.\-]/i', '', preg_replace('/^www\./i', '', $_SERVER['HTTP_HOST'] ?? 'localhost'));
$expediteur = 'no-reply@' . ($hote ?: 'localhost');
$sujet = '=?UTF-8?B?' . base64_encode("[$cabinet] Nouvelle demande de $nom") . '?=';
$corps = "Nouvelle demande reçue depuis le formulaire du site.\n\n"
       . "Nom : $nom\n"
       . "Courriel : $email\n"
       . 'Date : ' . date('d/m/Y H:i') . "\n"
       . "Consentement RGPD : oui\n\n"
       . "Message :\n" . wordwrap($message, 76) . "\n";
$entetes = [
    'From: =?UTF-8?B?' . base64_encode("Site $cabinet") . "?= <$expediteur>",
    "Reply-To: $email",
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: PHP',
];

$envoye = @mail($destinataire, $sujet, $corps, implode("\r\n", $entetes), '-f' . $expediteur);

if ($envoye) {
    repondre(true, 'Merci, votre message a bien été envoyé. Le cabinet vous répondra rapidement.');
}
repondre(false, 'Le message n’a pas pu être envoyé.', 500);
