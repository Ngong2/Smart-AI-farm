const { createHash } = require('node:crypto');
const mongoose = require('mongoose');
const CropAnalysis = require('../models/CropAnalysis');
const SoilReport = require('../models/SoilReport');
const WeatherAdvice = require('../models/WeatherAdvice');
const User = require('../models/User');

const pageSize = 20;
const importLimit = 50;

const text = (input) => ({
  $trim: { input: { $convert: { input, to: 'string', onNull: '', onError: '' } } }
});

const soilFindings = {
  $map: {
    input: { $ifNull: ['$analysis.findings', []] },
    as: 'finding',
    in: {
      title: text('$$finding.issue'),
      evidence: '$$finding.evidence',
      recommendation: '$$finding.recommendation',
      verification: '$$finding.verification'
    }
  }
};

const importedWeatherAlerts = {
  $map: {
    input: { $ifNull: ['$advice.alerts', []] },
    as: 'alert',
    in: {
      title: text('$$alert.type'),
      evidence: '$$alert.message',
      severity: '$$alert.severity',
      date: '$$alert.date'
    }
  }
};

const officialWeatherAlerts = {
  $map: {
    input: { $ifNull: ['$providerAlerts', []] },
    as: 'alert',
    in: {
      title: text('$$alert.headline'),
      evidence: '$$alert.message',
      recommendation: '$$alert.instructions',
      severity: '$$alert.severity',
      date: '$$alert.date'
    }
  }
};

const importedWeatherIssues = {
  $let: {
    vars: { alerts: importedWeatherAlerts },
    in: {
      $concatArrays: ['$$alerts', {
        $map: {
          input: {
            $filter: {
              input: { $ifNull: ['$advice.weatherRisks', []] },
              as: 'risk',
              cond: { $not: [{ $in: [
                { $toLower: text('$$risk') },
                { $map: { input: '$$alerts', as: 'alert', in: { $toLower: '$$alert.title' } } }
              ] }] }
            }
          },
          as: 'risk',
          in: { title: text('$$risk') }
        }
      }]
    }
  }
};

const reportTypes = new Map([
  ['crop', {
    model: CropAnalysis,
    importFields: ['cropType', 'plantPart', 'issueType', 'observations', 'detectedDisease', 'severity', 'confidence', 'recommendation', 'imageUrl', 'location'],
    title: '$cropType',
    note: '$observations',
    fields: {
      diagnosis: '$detectedDisease',
      plantPart: '$plantPart',
      issueType: '$issueType',
      severity: '$severity',
      confidence: '$confidence',
      status: '$status',
      yieldProtection: '$recommendation.yieldProtection'
    },
    issues: {
      $cond: [
        { $in: [{ $toLower: text('$detectedDisease') }, ['', 'healthy', 'unknown']] },
        [],
        [{
          title: text('$detectedDisease'),
          severity: '$severity',
          recommendation: '$recommendation.treatment',
          prevention: '$recommendation.prevention',
          organicMethods: '$recommendation.organicMethods'
        }]
      ]
    }
  }],
  ['soil', {
    model: SoilReport,
    importFields: ['soilType', 'soilColor', 'previousCrop', 'fieldObservations', 'waterSupply', 'measuredPh', 'analysis', 'suggestions', 'imageUrl'],
    title: '$soilType',
    note: '$analysis.summary',
    fields: {
      measuredPh: '$measuredPh',
      reportedPh: '$analysis.phLevel',
      fertility: '$analysis.fertility',
      organicMatter: '$analysis.organicMatter',
      nutrientChecks: '$analysis.nutrientDeficiency',
      fieldObservations: '$fieldObservations'
    },
    issues: {
      $let: {
        vars: { findings: soilFindings },
        in: {
          $cond: [
            { $and: [
              { $eq: [{ $size: '$$findings' }, 0] },
              { $regexMatch: { input: text('$analysis.fertility'), regex: /^(low|poor|very low)\b/i } }
            ] },
            [{ title: 'Low soil fertility', evidence: '$analysis.fertility' }],
            '$$findings'
          ]
        }
      }
    }
  }],
  ['weather', {
    model: WeatherAdvice,
    importFields: ['location', 'currentWeather', 'forecast', 'advice'],
    title: '$location',
    note: '$advice.plantingAdvice',
    fields: {
      temperature: '$currentWeather.temperature',
      humidity: '$currentWeather.humidity',
      windSpeed: '$currentWeather.windSpeed',
      conditions: '$currentWeather.description',
      irrigation: '$advice.irrigationNeeds'
    },
    issues: {
      $cond: [{ $eq: ['$source', 'import'] }, importedWeatherIssues, officialWeatherAlerts]
    }
  }]
]);

function reportPipeline(category, filter) {
  const { title, note, fields, issues } = reportTypes.get(category);
  return [
    { $match: filter },
    { $project: {
      userId: 1,
      createdAt: 1,
      source: 1,
      category: { $literal: category },
      title: text(title),
      location: text('$location'),
      note: text(note ?? { $literal: '' }),
      fields,
      issues: { $filter: { input: issues, as: 'issue', cond: { $ne: ['$$issue.title', ''] } } }
    } }
  ];
}

const withOwner = [
  { $lookup: {
    from: User.collection.name,
    localField: 'userId',
    foreignField: '_id',
    pipeline: [{ $project: { _id: 0, name: 1, location: 1 } }],
    as: 'owners'
  } },
  { $set: { owner: { $first: '$owners' } } },
  { $set: { location: { $cond: [{ $ne: ['$location', ''] }, '$location', '$owner.location'] } } },
  { $unset: ['owners', 'userId', 'owner.location'] }
];

async function getReports(req, res, farmer) {
  const { category = 'all', days = '0', page: pageValue = '1', q = '', issues = '0' } = req.query;
  const page = typeof pageValue === 'string' && /^[1-9]\d*$/.test(pageValue) ? Number(pageValue) : NaN;
  if ((category !== 'all' && !reportTypes.has(category)) || !['0', '7', '30', '90'].includes(days)
    || !['0', '1'].includes(issues) || typeof q !== 'string' || q.length > 100
    || !Number.isSafeInteger(page) || page > Math.floor(Number.MAX_SAFE_INTEGER / pageSize)) {
    return res.status(400).json({ success: false, message: 'Invalid report filters.' });
  }

  const now = new Date();
  const filter = farmer ? { userId: farmer._id } : {};
  if (days !== '0') filter.createdAt = { $gte: new Date(+now - Number(days) * 86400000), $lte: now };
  const [first, ...otherTypes] = category === 'all' ? [...reportTypes.keys()] : [category];
  const needle = q.trim();
  const filterIssueReports = issues === '1' ? [{ $match: { 'issues.0': { $exists: true } } }] : [];
  const reportContext = farmer ? [
    { $set: { location: { $cond: [{ $ne: ['$location', ''] }, '$location', { $literal: farmer.location || '' }] } } },
    { $unset: 'userId' }
  ] : withOwner;

  try {
    const pipeline = reportPipeline(first, filter);
    for (const type of otherTypes) {
      pipeline.push({ $unionWith: { coll: reportTypes.get(type).model.collection.name, pipeline: reportPipeline(type, filter) } });
    }
    if (needle) {
      const search = new RegExp(needle.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'i');
      const paths = ['title', 'location', 'note', 'issues.title', 'issues.evidence', 'fields.diagnosis', 'fields.plantPart', 'fields.fertility', 'fields.conditions'];
      if (!farmer) paths.push('owner.name');
      pipeline.push(...reportContext, { $match: { $or: paths.map((path) => ({ [path]: search })) } });
    }

    const [result] = await reportTypes.get(first).model.aggregate([
      ...pipeline,
      { $facet: {
        summary: [{ $group: {
          _id: '$category',
          reports: { $sum: 1 },
          flagged: { $sum: { $cond: [{ $gt: [{ $size: '$issues' }, 0] }, 1, 0] } }
        } }],
        topIssues: [
          { $unwind: '$issues' },
          { $group: {
            _id: { report: '$_id', category: '$category', issue: { $toLower: '$issues.title' } },
            title: { $first: '$issues.title' }
          } },
          { $group: {
            _id: { category: '$_id.category', issue: '$_id.issue' },
            title: { $first: '$title' },
            reports: { $sum: 1 }
          } },
          { $sort: { reports: -1, title: 1, '_id.category': 1 } },
          { $limit: 8 },
          { $project: { _id: 0, category: '$_id.category', title: 1, reports: 1 } }
        ],
        count: [...filterIssueReports, { $count: 'total' }],
        rows: [
          ...filterIssueReports,
          { $sort: { createdAt: -1, _id: -1, category: 1 } },
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize },
          ...(needle ? [] : reportContext)
        ]
      } }
    ]).allowDiskUse(true);

    const { rows = [], summary = [], topIssues = [], count = [] } = result || {};
    const total = count[0]?.total ?? 0;
    const categories = Object.fromEntries([...reportTypes.keys()].map((type) => [type, { reports: 0, flagged: 0 }]));
    for (const { _id, reports, flagged } of summary) categories[_id] = { reports, flagged };

    return res.json({
      success: true,
      data: { rows, total, pageSize, categories, topIssues },
      hasMore: total > page * pageSize
    });
  } catch (error) {
    console.error('[getReports]', error);
    return res.status(500).json({ success: false, message: 'Could not load report analytics.' });
  }
}

async function deleteAdminReport(req, res) {
  const type = reportTypes.get(req.params.category);
  if (!type || !mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Report not found.' });
  }

  try {
    const report = await type.model.findOneAndDelete({ _id: req.params.id }).select('_id');
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });
    return res.json({ success: true, message: 'Report deleted.' });
  } catch (error) {
    console.error('[deleteAdminReport]', error);
    return res.status(500).json({ success: false, message: 'Could not delete the report.' });
  }
}

function importFingerprint(category, report) {
  const stable = JSON.stringify(report, (key, value) => {
    if (key === '_id' || key === 'updatedAt') return undefined;
    if (value && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.keys(value).sort().map((field) => [field, value[field]]));
    }
    return value;
  });
  return new mongoose.Types.ObjectId(createHash('sha256').update(category).update(stable).digest('hex').slice(0, 24));
}

async function importReports(req, res, farmer) {
  const { category, records } = req.body || {};
  const type = reportTypes.get(category);
  if (!type || !Array.isArray(records) || !records.length || records.length > importLimit) {
    return res.status(400).json({ success: false, message: 'Choose a category and provide 1 to 50 reports.' });
  }

  const rowError = (index, message) => res.status(400).json({ success: false, message: 'Report ' + (index + 1) + ' — ' + message });
  const emails = records.map((record) => typeof record?.farmerEmail === 'string' ? record.farmerEmail.trim().toLowerCase() : '');
  const allowed = new Set(['farmerEmail', 'createdAt', ...type.importFields]);

  try {
    const owners = farmer
      ? [farmer]
      : await User.find({ role: 'farmer', email: { $in: [...new Set(emails.filter(Boolean))] } }).select('email').lean();
    const byEmail = new Map(owners.map((owner) => [owner.email.toLowerCase(), owner._id]));
    const operations = new Map();

    for (const [index, row] of records.entries()) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return rowError(index, 'Enter a report object.');
      const extra = Object.keys(row).find((key) => !allowed.has(key));
      if (extra) return rowError(index, 'Unsupported field "' + extra.slice(0, 80) + '". Use the category template.');

      const userId = farmer && !Object.hasOwn(row, 'farmerEmail') ? farmer._id : byEmail.get(emails[index]);
      if (!userId) {
        return rowError(index, farmer ? 'Use your own account email or omit farmerEmail.' : 'farmerEmail must match a registered farmer.');
      }
      if (typeof row.createdAt !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(row.createdAt)) {
        return rowError(index, 'Use a date such as 2026-01-25 or an ISO date and time in createdAt.');
      }
      const createdAt = new Date(row.createdAt);
      if (!Number.isFinite(+createdAt)) return rowError(index, 'Enter a valid createdAt date.');
      const calendarDate = row.createdAt.slice(0, 10);
      const calendarDay = new Date(calendarDate);
      if (!Number.isFinite(+calendarDay) || calendarDay.toISOString().slice(0, 10) !== calendarDate) {
        return rowError(index, 'Enter a valid createdAt calendar date.');
      }

      const values = Object.fromEntries(type.importFields.filter((field) => Object.hasOwn(row, field)).map((field) => [field, row[field]]));
      if (values.imageUrl != null && (typeof values.imageUrl !== 'string' || !/^https?:\/\/\S+$/i.test(values.imageUrl))) {
        return rowError(index, 'An imageUrl must be an HTTP or HTTPS URL.');
      }

      const document = new type.model({ ...values, userId, createdAt, source: 'import' });
      try {
        await document.validate();
      } catch (error) {
        if (error.name !== 'ValidationError') throw error;
        const field = Object.keys(error.errors)[0];
        return rowError(index, 'Missing or invalid value for "' + field + '".');
      }
      if (category === 'soil' && !row.soilType && document.measuredPh == null && !document.fieldObservations?.trim()
        && !document.analysis?.summary?.trim() && !document.analysis?.findings?.some((finding) => finding?.issue?.trim())) {
        return rowError(index, 'Provide a soil type, measured pH, field observations, or analysis findings.');
      }

      const report = document.toObject({ versionKey: false });
      const id = importFingerprint(category, report);
      delete report._id;
      if (type.model.schema.options.timestamps) report.updatedAt = new Date();
      operations.set(String(id), { updateOne: { filter: { _id: id }, update: { $setOnInsert: report }, upsert: true } });
    }

    // Upsert by content so retrying a file after a partial write cannot create duplicate reports.
    const result = await type.model.collection.bulkWrite([...operations.values()], { ordered: false });
    const imported = result.upsertedCount;
    return res.status(201).json({ success: true, data: { imported, skipped: records.length - imported } });
  } catch (error) {
    console.error('[importReports]', error);
    return res.status(500).json({ success: false, message: 'Could not finish the import. You can retry the same file.' });
  }
}

module.exports = {
  getAdminReports: (req, res) => getReports(req, res),
  getFarmerReports: (req, res) => getReports(req, res, req.user),
  importAdminReports: (req, res) => importReports(req, res),
  importFarmerReports: (req, res) => importReports(req, res, req.user),
  deleteAdminReport
};
