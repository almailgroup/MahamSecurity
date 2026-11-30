class PeerPerson {
  const PeerPerson({this.id, this.name, this.userType});

  final String? id;
  final String? name;
  final int? userType;

  factory PeerPerson.fromJson(Map<String, dynamic> json) {
    return PeerPerson(
      id: json['_id']?.toString(),
      name: json['name']?.toString(),
      userType: _asInt(json['userType']),
    );
  }
}

class PeerColleagueLookup {
  const PeerColleagueLookup({required this.siteId, required this.colleagues});

  final String siteId;
  final List<PeerPerson> colleagues;

  factory PeerColleagueLookup.fromJson(Map<String, dynamic> json) {
    return PeerColleagueLookup(
      siteId: json['siteId']?.toString() ?? '',
      colleagues: _people(json['colleagues']),
    );
  }
}

class PeerVerificationModel {
  const PeerVerificationModel({
    required this.id,
    required this.status,
    this.failureReason,
    this.photoUrl,
    this.submitNote,
    this.capturedAt,
    this.deadlineAt,
    this.createdAt,
    this.reviewNote,
    this.guard,
    this.colleague,
    this.assignedColleagues = const [],
    this.site,
    this.assignedBy,
  });

  final String id;
  final int status;
  final int? failureReason;
  final String? photoUrl;
  final String? submitNote;
  final DateTime? capturedAt;
  final DateTime? deadlineAt;
  final DateTime? createdAt;
  final String? reviewNote;
  final PeerPerson? guard;
  final PeerPerson? colleague;
  final List<PeerPerson> assignedColleagues;
  final PeerPerson? site;
  final PeerPerson? assignedBy;

  String get colleagueNames {
    final submitted = colleague?.name?.trim();
    if (submitted != null && submitted.isNotEmpty) return submitted;
    return assignedColleagues
        .map((person) => person.name?.trim())
        .whereType<String>()
        .where((name) => name.isNotEmpty)
        .join(', ');
  }

  factory PeerVerificationModel.fromJson(Map<String, dynamic> json) {
    final id = json['_id']?.toString() ?? '';
    if (id.isEmpty) {
      throw const FormatException('Missing peer verification id');
    }
    return PeerVerificationModel(
      id: id,
      status: _asInt(json['status']) ?? 0,
      failureReason: _asInt(json['failureReason']),
      photoUrl: _text(json['photoUrl']),
      submitNote: _text(json['submitNote']),
      capturedAt: _date(json['capturedAt']),
      deadlineAt: _date(json['deadlineAt']),
      createdAt: _date(json['createdAt']),
      reviewNote: _text(json['reviewNote']),
      guard: _person(json['guard']),
      colleague: _person(json['colleague']),
      assignedColleagues: _people(json['assignedColleagues']),
      site: _person(json['site']),
      assignedBy: _person(json['assignedBy']),
    );
  }
}

PeerPerson? _person(dynamic value) {
  if (value is Map<String, dynamic>) return PeerPerson.fromJson(value);
  if (value is Map) return PeerPerson.fromJson(Map<String, dynamic>.from(value));
  return null;
}

List<PeerPerson> _people(dynamic value) {
  if (value is! List) return const [];
  final people = <PeerPerson>[];
  for (final item in value) {
    if (item is! Map) continue;
    final person = PeerPerson.fromJson(Map<String, dynamic>.from(item));
    if ((person.id ?? '').isNotEmpty || (person.name ?? '').isNotEmpty) {
      people.add(person);
    }
  }
  return people;
}

String? _text(dynamic value) {
  final text = value?.toString().trim();
  if (text == null || text.isEmpty || text == 'null') return null;
  return text;
}

int? _asInt(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '');
}

DateTime? _date(dynamic value) {
  final text = value?.toString();
  if (text == null || text.isEmpty) return null;
  return DateTime.tryParse(text);
}
