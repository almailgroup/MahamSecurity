import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';

/// Scans a vehicle photo for text using on-device ML Kit OCR and guesses the
/// most likely vehicle/license plate number found in the image.
///
/// Many plates (e.g. Indian plates) print the number across two stacked
/// rows, such as `KA53` on top and `J2497` below it. This helper groups
/// text lines that are stacked in the same horizontal "column" and joins
/// them together (e.g. into `KA53J2497`) instead of returning a single line.
class VehicleNumberScannerHelper {
  VehicleNumberScannerHelper._();

  static final RegExp _nonAlphaNumericPattern = RegExp(r'[^A-Z0-9]');
  static final RegExp _letterPattern = RegExp(r'[A-Z]');
  static final RegExp _digitPattern = RegExp(r'[0-9]');

  /// Returns the best-guess vehicle number recognized in [imagePath], or
  /// `null` if no plausible candidate was found.
  static Future<String?> scanVehicleNumber(String imagePath) async {
    if (imagePath.isEmpty) return null;

    final textRecognizer = TextRecognizer(script: TextRecognitionScript.latin);
    try {
      final inputImage = InputImage.fromFilePath(imagePath);
      final RecognizedText recognizedText = await textRecognizer.processImage(inputImage);
      return _pickBestCandidate(recognizedText);
    } catch (_) {
      return null;
    } finally {
      await textRecognizer.close();
    }
  }

  static String? _pickBestCandidate(RecognizedText recognizedText) {
    final lines = <TextLine>[
      for (final block in recognizedText.blocks) ...block.lines,
    ];
    if (lines.isEmpty) return null;

    // Plate digits are bold and large; faint/tiny background text (e.g. a
    // tiled "INDIA" watermark or the small state/country label) is usually
    // much smaller, so filtering by line height drops that noise.
    final maxHeight = lines.map((line) => line.boundingBox.height).reduce((a, b) => a > b ? a : b);
    final significantLines = lines.where((line) => line.boundingBox.height >= maxHeight * 0.5).toList()
      ..sort((a, b) => a.boundingBox.top.compareTo(b.boundingBox.top));

    final clusters = _clusterStackedLines(significantLines);

    String? bestCandidate;
    int bestScore = -1;

    for (final cluster in clusters) {
      final cleaned = cluster
          .map((line) => line.text.toUpperCase().replaceAll(_nonAlphaNumericPattern, ''))
          .join();
      if (cleaned.length < 4 || cleaned.length > 13) continue;

      final hasLetter = _letterPattern.hasMatch(cleaned);
      final hasDigit = _digitPattern.hasMatch(cleaned);
      if (!hasLetter && !hasDigit) continue;

      final score = (hasLetter && hasDigit ? 100 : 0) + cleaned.length;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = cleaned;
      }
    }
    return bestCandidate;
  }

  /// Groups lines (already sorted top-to-bottom) that sit in the same
  /// horizontal column, one below the other, so multi-row plates are
  /// treated as a single candidate.
  static List<List<TextLine>> _clusterStackedLines(List<TextLine> sortedLines) {
    final clusters = <List<TextLine>>[];
    for (final line in sortedLines) {
      List<TextLine>? matchingCluster;
      for (final cluster in clusters) {
        if (_isStackedBelow(cluster.last, line)) {
          matchingCluster = cluster;
          break;
        }
      }
      if (matchingCluster != null) {
        matchingCluster.add(line);
      } else {
        clusters.add([line]);
      }
    }
    return clusters;
  }

  /// Whether [current] sits directly below [previous] in the same column,
  /// i.e. their horizontal ranges overlap substantially and the vertical
  /// gap between them is small relative to their line height.
  static bool _isStackedBelow(TextLine previous, TextLine current) {
    final prevRect = previous.boundingBox;
    final currRect = current.boundingBox;

    final overlapLeft = prevRect.left > currRect.left ? prevRect.left : currRect.left;
    final overlapRight = prevRect.right < currRect.right ? prevRect.right : currRect.right;
    final overlapWidth = overlapRight - overlapLeft;
    final minWidth = prevRect.width < currRect.width ? prevRect.width : currRect.width;
    final horizontallyAligned = minWidth > 0 && (overlapWidth / minWidth) >= 0.3;

    final verticalGap = currRect.top - prevRect.bottom;
    final avgHeight = (prevRect.height + currRect.height) / 2;
    final closeEnough = verticalGap <= avgHeight * 1.5;

    return horizontallyAligned && closeEnough;
  }
}
