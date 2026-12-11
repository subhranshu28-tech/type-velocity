package typevelocity;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Type Velocity scores API + static host.
 *
 * <p>A single-file Java 21 server with no third-party dependencies. It serves
 * the built React app and keeps a small global leaderboard on disk.
 *
 * <pre>
 *   GET  /api/health
 *   GET  /api/leaderboard?mode=all|racer|zombie|shooter|speed&limit=10
 *   POST /api/scores   {"name":"Vega","mode":"racer","wpm":52.4,"accuracy":97.1,"score":812}
 * </pre>
 *
 * Environment: PORT (8080), PUBLIC_DIR (public), DATA_DIR (data).
 */
public final class Server {

    private static final Set<String> MODES = Set.of("racer", "zombie", "shooter", "speed");
    private static final int MAX_NAME = 18;
    private static final int MAX_STORED = 400;
    private static final Object LOCK = new Object();
    private static final List<Score> SCORES = new ArrayList<>();

    private static Path publicDir;
    private static Path dataFile;

    private record Score(String name, String mode, double wpm, double accuracy, int score, long at) {
    }

    public static void main(String[] args) throws Exception {
        int port = envInt("PORT", 8080);
        publicDir = Path.of(env("PUBLIC_DIR", "public")).toAbsolutePath().normalize();
        Path dataDir = Path.of(env("DATA_DIR", "data")).toAbsolutePath().normalize();
        Files.createDirectories(dataDir);
        dataFile = dataDir.resolve("scores.ndjson");
        loadScores();

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/", Server::handleApi);
        server.createContext("/", Server::handleStatic);
        server.setExecutor(Executors.newFixedThreadPool(Math.max(4, Runtime.getRuntime().availableProcessors())));
        Runtime.getRuntime().addShutdownHook(new Thread(Server::saveScores, "scores-save"));

        server.start();
        System.out.printf(
            "Type Velocity listening on http://0.0.0.0:%d%n  static: %s%n  data:   %s%n",
            port, publicDir, dataFile);
    }

    /* ------------------------------------------------------------------ */
    /* API                                                                 */
    /* ------------------------------------------------------------------ */

    private static void handleApi(HttpExchange ex) throws IOException {
        addCors(ex);
        String path = ex.getRequestURI().getPath();

        if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
            ex.sendResponseHeaders(204, -1);
            ex.close();
            return;
        }

        try {
            if (path.equals("/api/health")) {
                if (!requireMethod(ex, "GET")) return;
                sendJson(ex, 200, "{\"status\":\"ok\",\"scores\":" + size()
                    + ",\"time\":\"" + Instant.now() + "\"}");
                return;
            }

            if (path.equals("/api/leaderboard")) {
                if (!requireMethod(ex, "GET")) return;
                Map<String, String> query = parseQuery(ex.getRequestURI());
                String mode = query.getOrDefault("mode", "all").toLowerCase(Locale.ROOT);
                int limit = clamp(parseInt(query.get("limit"), 10), 1, 50);
                sendJson(ex, 200, leaderboardJson(mode, limit));
                return;
            }

            if (path.equals("/api/scores")) {
                if (!requireMethod(ex, "POST")) return;
                byte[] body = ex.getRequestBody().readAllBytes();
                if (body.length > 4096) {
                    sendJson(ex, 413, "{\"error\":\"payload too large\"}");
                    return;
                }
                Score score = parseScore(new String(body, StandardCharsets.UTF_8));
                int rank = addScore(score);
                sendJson(ex, 201, "{\"ok\":true,\"rank\":" + rank + "}");
                return;
            }

            sendJson(ex, 404, "{\"error\":\"unknown endpoint\"}");
        } catch (IllegalArgumentException bad) {
            sendJson(ex, 400, "{\"error\":" + quote(bad.getMessage()) + "}");
        } catch (Exception unexpected) {
            unexpected.printStackTrace();
            sendJson(ex, 500, "{\"error\":\"internal error\"}");
        }
    }

    private static boolean requireMethod(HttpExchange ex, String method) throws IOException {
        String actual = ex.getRequestMethod();
        if (method.equalsIgnoreCase(actual)) return true;
        // HEAD is a body-less GET for read-only endpoints.
        if (method.equalsIgnoreCase("GET") && "HEAD".equalsIgnoreCase(actual)) return true;
        ex.getResponseHeaders().set("Allow", method + ", HEAD, OPTIONS");
        sendJson(ex, 405, "{\"error\":\"method not allowed\"}");
        return false;
    }

    private static int addScore(Score score) {
        int rank;
        synchronized (LOCK) {
            SCORES.add(score);
            SCORES.sort(Comparator.comparingInt(Score::score).reversed()
                .thenComparing(Comparator.comparingDouble(Score::wpm).reversed()));
            if (SCORES.size() > MAX_STORED) {
                SCORES.subList(MAX_STORED, SCORES.size()).clear();
            }
            rank = 1;
            for (Score other : SCORES) {
                if (other != score
                    && other.mode().equals(score.mode())
                    && (other.score() > score.score()
                        || (other.score() == score.score() && other.wpm() > score.wpm()))) {
                    rank++;
                }
            }
        }
        saveScores();
        return rank;
    }

    private static String leaderboardJson(String mode, int limit) {
        List<Score> copy;
        synchronized (LOCK) {
            copy = new ArrayList<>(SCORES);
        }
        List<Score> filtered = copy.stream()
            .filter(s -> mode.equals("all") || s.mode().equals(mode))
            .sorted(Comparator.comparingInt(Score::score).reversed()
                .thenComparing(Comparator.comparingDouble(Score::wpm).reversed()))
            .limit(limit)
            .toList();

        StringBuilder out = new StringBuilder(256);
        out.append("{\"mode\":").append(quote(mode))
            .append(",\"total\":").append(copy.size())
            .append(",\"entries\":[");
        for (int i = 0; i < filtered.size(); i++) {
            Score s = filtered.get(i);
            if (i > 0) out.append(',');
            out.append('{')
                .append("\"rank\":").append(i + 1).append(',')
                .append("\"name\":").append(quote(s.name())).append(',')
                .append("\"mode\":").append(quote(s.mode())).append(',')
                .append("\"wpm\":").append(s.wpm()).append(',')
                .append("\"accuracy\":").append(s.accuracy()).append(',')
                .append("\"score\":").append(s.score()).append(',')
                .append("\"at\":").append(s.at())
                .append('}');
        }
        out.append("]}");
        return out.toString();
    }

    private static Score parseScore(String json) {
        String name = cleanName(stringField(json, "name"));
        String mode = stringField(json, "mode");
        Double wpm = numberField(json, "wpm");
        Double accuracy = numberField(json, "accuracy");
        Double score = numberField(json, "score");

        if (name == null || name.isBlank()) throw new IllegalArgumentException("name is required");
        if (name.length() > MAX_NAME) throw new IllegalArgumentException("name is too long");
        if (mode == null) throw new IllegalArgumentException("mode is required");
        mode = mode.toLowerCase(Locale.ROOT);
        if (!MODES.contains(mode)) throw new IllegalArgumentException("unknown mode");
        if (wpm == null || wpm.isNaN() || wpm < 0 || wpm > 400)
            throw new IllegalArgumentException("wpm out of range");
        if (accuracy == null || accuracy.isNaN() || accuracy < 0 || accuracy > 100)
            throw new IllegalArgumentException("accuracy out of range");
        if (score == null || score.isNaN() || score < 0 || score > 100_000)
            throw new IllegalArgumentException("score out of range");

        return new Score(
            name,
            mode,
            round1(wpm),
            round1(accuracy),
            (int) Math.round(score),
            System.currentTimeMillis());
    }

    /** Strip control characters and collapse whitespace. */
    private static String cleanName(String raw) {
        if (raw == null) return null;
        String name = raw.replaceAll("\\p{Cntrl}", " ").replaceAll("\\s+", " ").trim();
        return name.isEmpty() ? null : name;
    }

    /* ------------------------------------------------------------------ */
    /* Static files                                                        */
    /* ------------------------------------------------------------------ */

    private static void handleStatic(HttpExchange ex) throws IOException {
        String method = ex.getRequestMethod();
        if (!method.equalsIgnoreCase("GET") && !method.equalsIgnoreCase("HEAD")) {
            sendText(ex, 405, "Method not allowed");
            return;
        }

        String uriPath = ex.getRequestURI().getPath();
        String relative = uriPath.equals("/") ? "index.html" : uriPath.substring(1);
        Path file = publicDir.resolve(relative).normalize();

        if (!file.startsWith(publicDir) || Files.isDirectory(file)) {
            file = publicDir.resolve("index.html");
        }
        if (!Files.isRegularFile(file)) {
            // Single-page app fallback for unknown routes.
            file = publicDir.resolve("index.html");
            if (!Files.isRegularFile(file)) {
                sendText(ex, 404, "Type Velocity frontend not found. Build it with `pnpm build`.");
                return;
            }
        }

        byte[] body = Files.readAllBytes(file);
        ex.getResponseHeaders().set("Content-Type", contentType(file));
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        ex.getResponseHeaders().set("Referrer-Policy", "no-referrer");
        if (relative.startsWith("assets/")) {
            ex.getResponseHeaders().set("Cache-Control", "public, max-age=31536000, immutable");
        } else {
            ex.getResponseHeaders().set("Cache-Control", "no-cache");
        }

        if (method.equalsIgnoreCase("HEAD")) {
            ex.sendResponseHeaders(200, -1);
            ex.close();
            return;
        }
        ex.sendResponseHeaders(200, body.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(body);
        }
    }

    private static String contentType(Path file) {
        String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
        if (name.endsWith(".html")) return "text/html; charset=utf-8";
        if (name.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (name.endsWith(".css")) return "text/css; charset=utf-8";
        if (name.endsWith(".json")) return "application/json; charset=utf-8";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        if (name.endsWith(".ico")) return "image/x-icon";
        if (name.endsWith(".webmanifest")) return "application/manifest+json";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    /* ------------------------------------------------------------------ */
    /* Persistence                                                         */
    /* ------------------------------------------------------------------ */

    private static void loadScores() {
        if (!Files.isRegularFile(dataFile)) return;
        try {
            for (String line : Files.readAllLines(dataFile, StandardCharsets.UTF_8)) {
                Score score = parseLine(line);
                if (score != null) SCORES.add(score);
            }
            SCORES.sort(Comparator.comparingInt(Score::score).reversed()
                .thenComparing(Comparator.comparingDouble(Score::wpm).reversed()));
            System.out.println("Loaded " + SCORES.size() + " scores from " + dataFile);
        } catch (IOException e) {
            System.err.println("Could not read scores: " + e.getMessage());
        }
    }

    private static void saveScores() {
        try {
            List<String> lines;
            synchronized (LOCK) {
                lines = SCORES.stream().map(Server::toLine).toList();
            }
            Path tmp = dataFile.resolveSibling(dataFile.getFileName() + ".tmp");
            Files.write(tmp, lines, StandardCharsets.UTF_8);
            Files.move(tmp, dataFile, StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            System.err.println("Could not save scores: " + e.getMessage());
        }
    }

    private static String toLine(Score s) {
        return "{\"name\":" + quote(s.name())
            + ",\"mode\":" + quote(s.mode())
            + ",\"wpm\":" + s.wpm()
            + ",\"accuracy\":" + s.accuracy()
            + ",\"score\":" + s.score()
            + ",\"at\":" + s.at() + "}";
    }

    private static Score parseLine(String line) {
        try {
            String name = stringField(line, "name");
            String mode = stringField(line, "mode");
            Double wpm = numberField(line, "wpm");
            Double accuracy = numberField(line, "accuracy");
            Double score = numberField(line, "score");
            Double at = numberField(line, "at");
            if (name == null || mode == null || wpm == null || accuracy == null
                || score == null || at == null || !MODES.contains(mode)) {
                return null;
            }
            return new Score(name, mode, wpm, accuracy, (int) Math.round(score), at.longValue());
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static int size() {
        synchronized (LOCK) {
            return SCORES.size();
        }
    }

    /* ------------------------------------------------------------------ */
    /* Tiny JSON helpers (flat objects only — enough for this API)        */
    /* ------------------------------------------------------------------ */

    private static final Pattern STRING_FIELD =
        Pattern.compile("\"(\\w+)\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"");
    private static final Pattern NUMBER_FIELD =
        Pattern.compile("\"(\\w+)\"\\s*:\\s*(-?\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?)");

    private static String stringField(String json, String key) {
        Matcher m = STRING_FIELD.matcher(json == null ? "" : json);
        while (m.find()) {
            if (m.group(1).equals(key)) return unescape(m.group(2));
        }
        return null;
    }

    private static Double numberField(String json, String key) {
        Matcher m = NUMBER_FIELD.matcher(json == null ? "" : json);
        while (m.find()) {
            if (m.group(1).equals(key)) {
                try {
                    return Double.parseDouble(m.group(2));
                } catch (NumberFormatException e) {
                    return null;
                }
            }
        }
        return null;
    }

    private static String quote(String value) {
        StringBuilder sb = new StringBuilder(value.length() + 2);
        sb.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        return sb.append('"').toString();
    }

    private static String unescape(String raw) {
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\\' && i + 1 < raw.length()) {
                char next = raw.charAt(++i);
                switch (next) {
                    case 'n' -> sb.append('\n');
                    case 'r' -> sb.append('\r');
                    case 't' -> sb.append('\t');
                    case 'u' -> {
                        if (i + 4 < raw.length()) {
                            try {
                                sb.append((char) Integer.parseInt(raw.substring(i + 1, i + 5), 16));
                                i += 4;
                            } catch (NumberFormatException e) {
                                sb.append('u');
                            }
                        }
                    }
                    default -> sb.append(next);
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /* ------------------------------------------------------------------ */
    /* HTTP plumbing                                                       */
    /* ------------------------------------------------------------------ */

    private static void sendJson(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        if ("HEAD".equalsIgnoreCase(ex.getRequestMethod())) {
            ex.sendResponseHeaders(status, -1);
            ex.close();
            return;
        }
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static void sendText(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static void addCors(HttpExchange ex) {
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
        ex.getResponseHeaders().set("Access-Control-Max-Age", "86400");
    }

    private static Map<String, String> parseQuery(URI uri) {
        Map<String, String> out = new HashMap<>();
        String raw = uri.getRawQuery();
        if (raw == null || raw.isEmpty()) return out;
        for (String pair : raw.split("&")) {
            int eq = pair.indexOf('=');
            if (eq <= 0) continue;
            String key = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
            String value = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
            out.put(key, value);
        }
        return out;
    }

    private static int parseInt(String value, int fallback) {
        try {
            return value == null ? fallback : Integer.parseInt(value.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private static String env(String key, String fallback) {
        String value = System.getenv(key);
        return value == null || value.isBlank() ? fallback : value;
    }

    private static int envInt(String key, int fallback) {
        try {
            return Integer.parseInt(env(key, String.valueOf(fallback)));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private Server() {
    }
}
