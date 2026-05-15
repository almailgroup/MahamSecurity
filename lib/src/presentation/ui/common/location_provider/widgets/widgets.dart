class LocationArgs {
  final List<double>? position;
  final String? address;
  final bool isPicker;

  const LocationArgs({this.position, this.address, this.isPicker = false});

  Map<String, dynamic> toMap() {
    return {'position': position, 'address': address, 'isPicker': isPicker};
  }

  factory LocationArgs.fromMap(Map<String, dynamic> map) {
    return LocationArgs(
      position: map['position'] as List<double>?,
      address: map['address'] as String?,
      isPicker: map['isPicker'] as bool? ?? false,
    );
  }
}
