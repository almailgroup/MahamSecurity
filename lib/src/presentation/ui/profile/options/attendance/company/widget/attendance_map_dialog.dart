import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AttendanceMapDialog extends StatefulWidget {
  final List<Attendance>? attendances;
  final String timezone;
  final String? guardName;

  const AttendanceMapDialog({super.key, required this.attendances, required this.timezone, this.guardName});

  @override
  State<AttendanceMapDialog> createState() => _AttendanceMapDialogState();
}

class _AttendanceMapDialogState extends State<AttendanceMapDialog> {
  int _selectedIndex = 0;
  bool _isCheckIn = true;
  GoogleMapController? _mapController;
  final Set<Marker> _markers = {};

  @override
  void initState() {
    super.initState();
    _initSelection();
  }

  void _initSelection() {
    final attendances = widget.attendances ?? [];
    for (int i = 0; i < attendances.length; i++) {
      if (attendances[i].checkIn != null) {
        _selectedIndex = i;
        _isCheckIn = true;
        _updateMarkers();
        return;
      } else if (attendances[i].checkOut != null) {
        _selectedIndex = i;
        _isCheckIn = false;
        _updateMarkers();
        return;
      }
    }
  }

  void _updateMarkers() {
    _markers.clear();
    final attendance = widget.attendances?[_selectedIndex];
    final location = _isCheckIn ? attendance?.checkInLocation : attendance?.checkOutLocation;

    if (location != null && location.location.coordinates.length >= 2) {
      final lat = location.location.coordinates.last;
      final lng = location.location.coordinates.first;
      _markers.add(
        Marker(
          markerId: MarkerId('attendance_${_selectedIndex}_${_isCheckIn ? 'in' : 'out'}'),
          position: LatLng(lat, lng),
        ),
      );
    }
  }

  void _onEntryTap(int index, bool isCheckIn) {
    setState(() {
      _selectedIndex = index;
      _isCheckIn = isCheckIn;
      _updateMarkers();
    });

    final attendance = widget.attendances?[index];
    final location = isCheckIn ? attendance?.checkInLocation : attendance?.checkOutLocation;
    if (location != null && location.location.coordinates.length >= 2 && _mapController != null) {
      final lat = location.location.coordinates.last;
      final lng = location.location.coordinates.first;
      _mapController!.animateCamera(CameraUpdate.newLatLng(LatLng(lat, lng)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return _buildMobileLayout(context);
  }

  Widget _buildMobileLayout(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final attendances = List<Attendance>.from(widget.attendances ?? [])
      ..sort((a, b) {
        if (a.checkIn == null && b.checkIn == null) return 0;
        if (a.checkIn == null) return 1;
        if (b.checkIn == null) return -1;
        return a.checkIn!.compareTo(b.checkIn!);
      });

    String? displayName = widget.guardName;
    return Scaffold(
      appBar: CustomAppBar(title: '${context.localizations.mapView} ${displayName != null ? "- $displayName" : ""}'),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(child: _buildMapSection(attendances)),
            Container(
              height: 80,
              decoration: BoxDecoration(
                color: colorScheme.surface,
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.05),
                    blurRadius: 10,
                    spreadRadius: 2,
                    offset: const Offset(0, -5),
                  ),
                ],
              ),
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.all(Spacing.medium),
                itemCount: attendances.length * 2,
                separatorBuilder: (context, index) => const Gap(Spacing.small),
                itemBuilder: (context, index) {
                  final attendanceIndex = index ~/ 2;
                  final isCheckInEntry = index % 2 == 0;
                  final attendance = attendances[attendanceIndex];
                  final time = isCheckInEntry ? attendance.checkIn : attendance.checkOut;
                  if (time == null) return const SizedBox.shrink();

                  final isSelected = _selectedIndex == attendanceIndex && _isCheckIn == isCheckInEntry;

                  return GestureDetector(
                    onTap: () => _onEntryTap(attendanceIndex, isCheckInEntry),
                    child: Container(
                      width: 150,
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: isSelected ? colorScheme.primaryContainer.withValues(alpha: 0.3) : colorScheme.surface,
                        borderRadius: BorderRadius.circular(Spacing.small),
                        border: Border.all(color: isSelected ? colorScheme.primary : colorScheme.outlineVariant),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 32,
                            height: 32,
                            decoration: BoxDecoration(
                              color: isCheckInEntry ? StatusColor.of(context).success : colorScheme.error,
                              shape: BoxShape.circle,
                            ),
                            alignment: Alignment.center,
                            child: isCheckInEntry
                                ? SvgImageFromAsset.square(
                                    SvgIcons.icnArrowDownLeft,
                                    size: 20,
                                    color: colorScheme.onPrimary,
                                  )
                                : SvgImageFromAsset.square(
                                    SvgIcons.icnArrowUpRight,
                                    size: 20,
                                    color: colorScheme.onPrimary,
                                  ),
                          ),
                          const Gap(Spacing.small),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(
                                  isCheckInEntry ? context.localizations.checkIn : context.localizations.checkOut,
                                  style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                Text(
                                  time.convertUtcToZone(widget.timezone, 'hh:mm a'),
                                  style: textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    fontFeatures: [const FontFeature.tabularFigures()],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMapSection(List<Attendance> attendances) {
    if (attendances.isEmpty) return const SizedBox.shrink();

    return Stack(
      children: [
        GoogleMap(
          initialCameraPosition: CameraPosition(
            target: LatLng(
              _isCheckIn
                  ? (attendances[_selectedIndex].checkInLocation?.location.coordinates.last ?? 0)
                  : (attendances[_selectedIndex].checkOutLocation?.location.coordinates.last ?? 0),
              _isCheckIn
                  ? (attendances[_selectedIndex].checkInLocation?.location.coordinates.first ?? 0)
                  : (attendances[_selectedIndex].checkOutLocation?.location.coordinates.first ?? 0),
            ),
            zoom: 15,
          ),
          markers: _markers,
          onMapCreated: (controller) {
            _mapController = controller;
            _updateMarkers();
          },
          myLocationButtonEnabled: false,
          zoomControlsEnabled: true,
        ),
        Positioned(
          top: Spacing.medium,
          left: Spacing.medium,
          right: Spacing.medium,
          child: _buildInfoCard(attendances[_selectedIndex]),
        ),
      ],
    );
  }

  Widget _buildInfoCard(Attendance attendance) {
    final location = _isCheckIn ? attendance.checkInLocation : attendance.checkOutLocation;
    if (location == null) return const SizedBox.shrink();

    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(maxWidth: 350),
      padding: const EdgeInsets.all(Spacing.medium),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: BorderRadius.circular(Spacing.small),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 10,
            spreadRadius: 1,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Container(
                width: 12,
                height: 12,
                decoration: BoxDecoration(
                  color: _isCheckIn ? StatusColor.of(context).success : colorScheme.error,
                  shape: BoxShape.circle,
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Text(
                  '${_isCheckIn ? context.localizations.checkIn : context.localizations.checkOut}: '
                  '${(_isCheckIn ? attendance.checkIn : attendance.checkOut)?.convertUtcToZone(widget.timezone, 'hh:mm a')}',
                  style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          const Gap(Spacing.small),
          Text(
            location.address?.fullAddress ?? '-',
            style: textTheme.bodyMedium,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const Gap(Spacing.xSmall),
          Text(
            '${context.localizations.coordinates}: ${location.location.coordinates.last}, ${location.location.coordinates.first}',
            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

Future<void> showAttendanceMapDialog(BuildContext context, List<Attendance>? data, {String? guardName}) async {
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();

  await showGeneralDialog(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Attendance Map',
    pageBuilder: (context, animation, secondaryAnimation) {
      return AttendanceMapDialog(attendances: data, timezone: timezone, guardName: guardName);
    },
  );
}
