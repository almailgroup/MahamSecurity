class LocationArgs {
  final List<double>? position;
  final String? address;

  const LocationArgs({this.position, this.address});

  Map<String, dynamic> toMap() {
    return {'position': position, 'address': address};
  }

  factory LocationArgs.fromMap(Map<String, dynamic> map) {
    return LocationArgs(position: map['position'] as List<double>?, address: map['address'] as String?);
  }
}
